// DEMO backend for the `Api` contract. Runs entirely in the browser against the demo store and re-uses the
// SAME pure pricing / availability / cancellation modules as the production Edge Functions.
// Inventory operations are serialised with a mutex to emulate the database's transactional guarantees
// (row locks + exclusion constraint) — see supabase/migrations for the real implementation.
import { allocateUnits, freeUnits, nightlyAvailability, canReserve, remainingCapacity } from '@shared/availability.ts'
import { evaluateCancellation } from '@shared/cancellation.ts'
import { addDays, today as todayOf } from '@shared/dates.ts'
import { computeQuote, type PricingContext } from '@shared/pricing.ts'
import { generateReference } from '@shared/reference.ts'
import { canTransition, derivePaymentStatus } from '@shared/status.ts'
import { can, permissionsFor } from '@shared/permissions.ts'
import type { AppRole, BookingStatus, Permission, QuoteRequest, QuoteResult } from '@shared/types.ts'
import { accommodationSource, pricingSettingsFrom } from './engine/context'
import { currentDemoUserId } from './auth/demoAuth'
import { store, eq, inList } from './store'
import { ApiError, type Api, type AvailabilityCheck, type BookingAuth, type BookingDetail, type CreateBookingInput, type CreateBookingResult } from './api.types'
import type { Booking, Payment, Refund } from '@/types/db'

// ── helpers ──────────────────────────────────────────────────────────────────
let chain: Promise<unknown> = Promise.resolve()
/** Serialise critical sections (emulates `SELECT … FOR UPDATE` / serialisable transactions). */
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn)
  chain = run.catch(() => undefined)
  return run
}

const nowIso = () => new Date().toISOString()
const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return hex(new Uint8Array(buf))
}
function randomToken(): string { return hex(crypto.getRandomValues(new Uint8Array(24))) }

async function currentRoles(): Promise<AppRole[]> {
  const id = currentDemoUserId()
  if (!id) return []
  return (await store.list('user_roles', { filters: [eq('user_id', id)] })).map((r) => r.role)
}
async function requirePermission(p: Permission): Promise<string> {
  const id = currentDemoUserId()
  if (!id) throw new ApiError('unauthenticated', 'Please sign in.')
  const roles = await currentRoles()
  if (!can(roles, p)) throw new ApiError('forbidden', 'You do not have permission to do that.')
  return id
}
async function audit(action: string, entity: string, entityId: string | null, diff: unknown = null) {
  await store.insert('audit_logs', { actor_id: currentDemoUserId(), action, entity, entity_id: entityId, diff, created_at: nowIso() })
}
async function notify(opts: { userId?: string | null; audience: 'user' | 'staff'; type: string; title: string; body: string; data?: Record<string, unknown>; email?: boolean }) {
  const base = { user_id: opts.userId ?? null, audience: opts.audience, type: opts.type, title: opts.title, body: opts.body, data: opts.data ?? {}, provider_message_id: null, read_at: null, created_at: nowIso() }
  await store.insert('notifications', { ...base, channel: 'in_app', delivery_status: 'sent' })
  // Email/SMS/WhatsApp: no provider is connected in demo mode. We record that honestly instead of claiming delivery.
  if (opts.email) await store.insert('notifications', { ...base, channel: 'email', delivery_status: 'not_configured' })
}
async function pricingSettings() { return pricingSettingsFrom(await store.list('business_settings')) }

async function history(bookingId: string, from: BookingStatus | null, to: BookingStatus, note: string | null, by: string | null) {
  await store.insert('booking_status_history', { booking_id: bookingId, from_status: from, to_status: to, note, changed_by: by, created_at: nowIso() })
}
async function setStatus(b: Booking, to: BookingStatus, note: string | null, by: string | null, extra: Partial<Booking> = {}): Promise<Booking> {
  if (b.status !== to && !canTransition(b.status, to)) throw new ApiError('conflict', `A ${b.status.replace('_', ' ')} booking cannot become ${to.replace('_', ' ')}.`)
  const updated = await store.update('bookings', b.id, { status: to, ...extra })
  if (b.status !== to) await history(b.id, b.status, to, note, by)
  return updated
}

// ── inventory ────────────────────────────────────────────────────────────────
/** Expire unpaid holds past their expiry, releasing inventory (mirrors the SQL `expire_inventory_holds()`). */
export async function expireHolds(now = new Date()): Promise<number> {
  return withLock(async () => {
    const stale = await store.list('bookings', { filters: [eq('status', 'awaiting_payment')] })
    let n = 0
    for (const b of stale) {
      if (!b.hold_expires_at || new Date(b.hold_expires_at) > now) continue
      await releaseInventory(b.id, 'expired')
      await setStatus(b, 'expired', 'Payment window elapsed', null, { hold_expires_at: null })
      const pend = await store.list('payments', { filters: [eq('booking_id', b.id), eq('status', 'pending')] })
      for (const p of pend) await store.update('payments', p.id, { status: 'expired' })
      n++
    }
    return n
  })
}
async function releaseInventory(bookingId: string, to: 'released' | 'expired') {
  const holds = await store.list('inventory_holds', { filters: [eq('booking_id', bookingId)] })
  for (const h of holds) {
    if (h.status !== 'active' && h.status !== 'converted') continue
    if (h.kind === 'session' && h.session_id) {
      const s = await store.get('experience_sessions', h.session_id)
      if (s) await store.update('experience_sessions', s.id, { reserved_count: Math.max(0, s.reserved_count - h.quantity) })
    }
    if (h.kind === 'departure' && h.departure_id) {
      const d = await store.get('package_departures', h.departure_id)
      if (d) await store.update('package_departures', d.id, { seats_reserved: Math.max(0, d.seats_reserved - h.quantity) })
    }
    await store.update('inventory_holds', h.id, { status: to })
  }
}

async function buildContext(req: QuoteRequest, userId: string | null): Promise<PricingContext> {
  const settings = await pricingSettings()
  const extras = await store.list('extras', { filters: [eq('active', true)] })
  const ctx: PricingContext = { settings, extras }
  const code = req.promoCode?.trim()
  if (code) {
    const promos = await store.list('promotions', { filters: [{ col: 'code', op: 'ilike', value: code }] })
    ctx.promotion = promos.find((p) => p.code.toLowerCase() === code.toLowerCase()) ?? null
    if (ctx.promotion && userId) ctx.userRedemptions = await store.count('promotion_redemptions', [eq('promotion_id', ctx.promotion.id), eq('user_id', userId)])
  }
  if (req.category === 'accommodation') {
    const acc = await store.first('accommodations', [eq('id', req.accommodationId), eq('status', 'published')])
    if (acc) {
      const plans = await store.list('rate_plans', { filters: [eq('accommodation_id', acc.id)] })
      const seasonal = await store.list('seasonal_rates', { filters: [inList('rate_plan_id', plans.map((p) => p.id))] })
      ctx.accommodation = accommodationSource(acc, plans, seasonal)
    }
  } else if (req.category === 'experience') {
    ctx.experience = await store.first('experiences', [eq('id', req.experienceId), eq('status', 'published')])
    ctx.session = await store.get('experience_sessions', req.sessionId)
  } else {
    ctx.pkg = await store.first('packages', [eq('id', req.packageId), eq('status', 'published')])
    ctx.departure = await store.get('package_departures', req.departureId)
  }
  return ctx
}

async function quote(req: QuoteRequest): Promise<QuoteResult> {
  return computeQuote(req, await buildContext(req, currentDemoUserId()))
}

async function checkAvailabilityNow(req: QuoteRequest): Promise<AvailabilityCheck> {
  if (req.category === 'accommodation') {
    const [units, holds, blocks] = await Promise.all([store.list('accommodation_units', { filters: [eq('accommodation_id', req.accommodationId)] }), store.list('inventory_holds'), store.list('unit_blocks')])
    const free = freeUnits(units, req.accommodationId, req.checkIn, req.checkOut, holds.filter((h) => h.unit_id != null) as never, blocks)
    return free.length >= req.rooms ? { available: true, remaining: free.length } : { available: false, remaining: free.length, reason: free.length ? `Only ${free.length} room(s) are free on those dates.` : 'Sorry, nothing is available on those dates.' }
  }
  const people = req.adults + req.children
  if (req.category === 'experience') {
    const s = await store.get('experience_sessions', req.sessionId)
    if (!s || s.status !== 'open') return { available: false, reason: 'That session is not available.' }
    const rem = remainingCapacity(s.capacity, s.reserved_count)
    return canReserve(s.capacity, s.reserved_count, people) ? { available: true, remaining: rem } : { available: false, remaining: rem, reason: rem ? `Only ${rem} space(s) left in this session.` : 'This session is fully booked.' }
  }
  const d = await store.get('package_departures', req.departureId)
  if (!d || d.status !== 'open') return { available: false, reason: 'That departure is not available.' }
  const rem = remainingCapacity(d.seats_total, d.seats_reserved)
  return canReserve(d.seats_total, d.seats_reserved, people) ? { available: true, remaining: rem } : { available: false, remaining: rem, reason: rem ? `Only ${rem} seat(s) left on this departure.` : 'This departure is sold out.' }
}

// ── booking creation ─────────────────────────────────────────────────────────
async function createBooking(input: CreateBookingInput): Promise<CreateBookingResult> {
  await expireHolds()
  return withLock(async () => {
    const userId = currentDemoUserId()
    const req = input.request
    const ctx = await buildContext(req, userId)
    const res = computeQuote(req, ctx)
    if (!res.ok) throw new ApiError('validation', res.errors[0].message, res.errors)
    const q = res.quote
    if (!input.guest.name.trim() || !/^\S+@\S+\.\S+$/.test(input.guest.email)) throw new ApiError('validation', 'A valid name and email are required.')

    const bookingId = crypto.randomUUID()
    const holds: { kind: 'unit' | 'session' | 'departure'; unit_id: string | null; session_id: string | null; departure_id: string | null; start: string | null; end: string | null; qty: number }[] = []
    const items: Parameters<typeof store.insert<'booking_items'>>[1][] = []
    let endDate: string | null = null
    let startDate = q.startDate
    const people = req.adults + req.children

    if (req.category === 'accommodation') {
      const [units, allHolds, blocks] = await Promise.all([store.list('accommodation_units', { filters: [eq('accommodation_id', req.accommodationId)] }), store.list('inventory_holds'), store.list('unit_blocks')])
      const picked = allocateUnits(freeUnits(units, req.accommodationId, req.checkIn, req.checkOut, allHolds.filter((h) => h.unit_id != null) as never, blocks), req.rooms)
      if (!picked) throw new ApiError('unavailable', 'Sorry — those dates were just taken. Please choose different dates.')
      endDate = req.checkOut
      const acc = ctx.accommodation!
      const perRoomTotal = Math.round(q.subtotal_minor / req.rooms)
      picked.forEach((u, i) => {
        holds.push({ kind: 'unit', unit_id: u.id, session_id: null, departure_id: null, start: req.checkIn, end: req.checkOut, qty: 1 })
        items.push({ booking_id: bookingId, kind: 'accommodation_unit', accommodation_id: acc.id, unit_id: u.id, experience_id: null, session_id: null, package_id: null, departure_id: null, extra_id: null, start_date: req.checkIn, end_date: req.checkOut, quantity: 1, adults: i === 0 ? req.adults : 0, children: i === 0 ? req.children : 0, unit_price_minor: perRoomTotal, total_minor: perRoomTotal, description: `${acc.name} · ${q.nights} night(s)` })
      })
    } else if (req.category === 'experience') {
      const s = (await store.get('experience_sessions', req.sessionId))!
      if (!canReserve(s.capacity, s.reserved_count, people)) throw new ApiError('unavailable', s.capacity - s.reserved_count > 0 ? `Only ${s.capacity - s.reserved_count} space(s) left in this session.` : 'This session is fully booked.')
      await store.update('experience_sessions', s.id, { reserved_count: s.reserved_count + people })
      holds.push({ kind: 'session', unit_id: null, session_id: s.id, departure_id: null, start: s.starts_at.slice(0, 10), end: null, qty: people })
      items.push({ booking_id: bookingId, kind: 'experience_session', accommodation_id: null, unit_id: null, experience_id: ctx.experience!.id, session_id: s.id, package_id: null, departure_id: null, extra_id: null, start_date: s.starts_at.slice(0, 10), end_date: null, quantity: people, adults: req.adults, children: req.children, unit_price_minor: Math.round(q.subtotal_minor / people), total_minor: q.subtotal_minor, description: ctx.experience!.name })
    } else {
      const d = (await store.get('package_departures', req.departureId))!
      if (!canReserve(d.seats_total, d.seats_reserved, people)) throw new ApiError('unavailable', d.seats_total - d.seats_reserved > 0 ? `Only ${d.seats_total - d.seats_reserved} seat(s) left.` : 'This departure is sold out.')
      await store.update('package_departures', d.id, { seats_reserved: d.seats_reserved + people })
      endDate = d.returns_on
      startDate = d.departs_on
      holds.push({ kind: 'departure', unit_id: null, session_id: null, departure_id: d.id, start: d.departs_on, end: d.returns_on, qty: people })
      items.push({ booking_id: bookingId, kind: 'package_departure', accommodation_id: null, unit_id: null, experience_id: null, session_id: null, package_id: ctx.pkg!.id, departure_id: d.id, extra_id: null, start_date: d.departs_on, end_date: d.returns_on, quantity: people, adults: req.adults, children: req.children, unit_price_minor: Math.round(q.subtotal_minor / people), total_minor: q.subtotal_minor, description: ctx.pkg!.name })
    }

    const holdMinutes = ctx.settings.holdMinutes
    const holdExpires = new Date(Date.now() + holdMinutes * 60_000).toISOString()
    const token = userId ? null : randomToken()
    const dueNow = input.payOption === 'deposit' && q.deposit_applied ? q.deposit_minor : q.total_minor

    let reference = ''
    for (let i = 0; i < 6; i++) {
      reference = generateReference()
      if (!(await store.first('bookings', [eq('reference', reference)]))) break
    }
    const now = nowIso()
    const booking = await store.insert('bookings', {
      id: bookingId, reference, user_id: userId, category: req.category, status: 'awaiting_payment', payment_status: 'unpaid',
      guest_name: input.guest.name.trim(), guest_email: input.guest.email.trim().toLowerCase(), guest_phone: input.guest.phone, currency: q.currency,
      subtotal_minor: q.subtotal_minor, discount_minor: q.discount_minor, service_charge_minor: q.service_charge_minor, tax_minor: q.tax_minor, total_minor: q.total_minor,
      deposit_minor: dueNow, amount_paid_minor: 0, amount_refunded_minor: 0, promotion_id: ctx.promotion && q.promo ? ctx.promotion.id : null, promo_code: q.promo?.code ?? null,
      special_requests: input.specialRequests?.trim() || null, price_breakdown: q, start_date: startDate, end_date: endDate, hold_expires_at: holdExpires,
      access_token_hash: token ? await sha256(token) : null, cancellation_requested_at: null, cancelled_at: null, cancellation_reason: null, confirmed_at: null, created_at: now, updated_at: now,
    })
    await history(bookingId, null, 'pending', 'Booking created', userId)
    await history(bookingId, 'pending', 'awaiting_payment', 'Inventory held pending payment', userId)
    for (const it of items) await store.insert('booking_items', it)
    for (const h of holds) await store.insert('inventory_holds', { booking_id: bookingId, kind: h.kind, unit_id: h.unit_id, session_id: h.session_id, departure_id: h.departure_id, start_date: h.start, end_date: h.end, quantity: h.qty, status: 'active', expires_at: holdExpires, created_at: now })
    await store.insert('booking_guests', { booking_id: bookingId, full_name: input.guest.name.trim(), age_group: 'adult', is_lead: true, email: input.guest.email, phone: input.guest.phone, notes: null })
    for (const g of input.additionalGuests ?? []) if (g.fullName.trim()) await store.insert('booking_guests', { booking_id: bookingId, full_name: g.fullName.trim(), age_group: g.ageGroup, is_lead: false, email: null, phone: null, notes: null })
    await notify({ audience: 'staff', type: 'booking.created', title: `New booking ${reference}`, body: `${booking.guest_name} · ${req.category}`, data: { reference } })
    return { booking: booking as Booking, quote: q, accessToken: token, holdExpiresAt: holdExpires }
  })
}

// ── reads ────────────────────────────────────────────────────────────────────
async function authorise(b: Booking, auth?: BookingAuth): Promise<boolean> {
  const uid = currentDemoUserId()
  if (uid && b.user_id === uid) return true
  if (uid && can(await currentRoles(), 'bookings.read')) return true
  if (auth?.accessToken && b.access_token_hash && (await sha256(auth.accessToken)) === b.access_token_hash) return true
  return false
}
async function policyFor(b: Booking, items: { accommodation_id: string | null; experience_id: string | null; package_id: string | null }[]) {
  const it = items[0]
  const src = it?.accommodation_id ? await store.get('accommodations', it.accommodation_id) : it?.experience_id ? await store.get('experiences', it.experience_id) : it?.package_id ? await store.get('packages', it.package_id) : null
  return src?.cancellation_policy_id ? store.get('cancellation_policies', src.cancellation_policy_id) : null
}
function startTimestamp(b: Booking): string {
  return `${b.start_date ?? todayOf()}T${b.category === 'accommodation' ? '14:00' : '00:00'}:00.000Z`
}
async function getBooking(reference: string, auth?: BookingAuth): Promise<BookingDetail | null> {
  await expireHolds()
  const b = await store.first('bookings', [eq('reference', reference.trim().toUpperCase())])
  if (!b || !(await authorise(b, auth))) return null
  const [items, guests, payments, refunds, hist] = await Promise.all([
    store.list('booking_items', { filters: [eq('booking_id', b.id)] }), store.list('booking_guests', { filters: [eq('booking_id', b.id)] }),
    store.list('payments', { filters: [eq('booking_id', b.id)], order: [{ col: 'created_at', asc: false }] }), store.list('refunds', { filters: [eq('booking_id', b.id)] }),
    store.list('booking_status_history', { filters: [eq('booking_id', b.id)], order: [{ col: 'created_at', asc: true }] }),
  ])
  const policy = await policyFor(b, items)
  const refundEstimateMinor = policy && ['confirmed', 'partially_paid'].includes(b.status) ? evaluateCancellation(policy.rules, startTimestamp(b), b.amount_paid_minor - b.amount_refunded_minor).refundMinor : 0
  return { booking: b, items, guests, payments, refunds, history: hist, policy, refundEstimateMinor }
}

// ── payments ─────────────────────────────────────────────────────────────────
export const SANDBOX_SECRET = 'demo-sandbox-secret'
export function sandboxSignature(eventId: string, paymentId: string, status: string): string {
  let h = 5381
  for (const ch of `${SANDBOX_SECRET}|${eventId}|${paymentId}|${status}`) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0
  return h.toString(16)
}

/** Idempotent payment result handler shared by webhook-style callers (mirrors the Edge Function). */
async function applyPaymentResult(paymentId: string, status: 'succeeded' | 'failed', providerRef: string | null, reason?: string): Promise<Payment> {
  return withLock(async () => {
    const p = await store.get('payments', paymentId)
    if (!p) throw new ApiError('not_found', 'Payment not found.')
    if (p.status === 'succeeded' || p.status === 'failed') return p // already terminal ⇒ idempotent
    const b = (await store.get('bookings', p.booking_id))!
    if (status === 'failed') {
      const failed = await store.update('payments', p.id, { status: 'failed', failure_reason: reason ?? 'Payment declined' })
      await store.update('bookings', b.id, { payment_status: b.amount_paid_minor > 0 ? 'partially_paid' : 'failed' })
      await notify({ userId: b.user_id, audience: 'user', type: 'payment.failed', title: 'Payment failed', body: `Your payment for ${b.reference} did not go through.`, data: { reference: b.reference }, email: true })
      return failed
    }
    // A payment that arrives after the hold expired is only honoured if the inventory is still available.
    if (b.status === 'expired') {
      await store.update('payments', p.id, { status: 'succeeded', paid_at: nowIso(), provider_reference: providerRef })
      await store.update('bookings', b.id, { amount_paid_minor: b.amount_paid_minor + p.amount_minor, payment_status: 'paid' })
      await notify({ audience: 'staff', type: 'payment.received_after_expiry', title: `Payment after expiry: ${b.reference}`, body: 'A payment was received after the hold expired. Review for manual allocation or refund.', data: { reference: b.reference } })
      return (await store.get('payments', p.id))!
    }
    const done = await store.update('payments', p.id, { status: 'succeeded', paid_at: nowIso(), provider_reference: providerRef ?? p.provider_reference })
    const paid = b.amount_paid_minor + p.amount_minor
    const target: BookingStatus = paid >= b.total_minor ? 'confirmed' : 'partially_paid'
    const payStatus = derivePaymentStatus({ totalMinor: b.total_minor, paidMinor: paid, refundedMinor: b.amount_refunded_minor, hasPendingPayment: false, hasPendingRefund: false })
    const fresh = (await store.get('bookings', b.id))!
    await setStatus(fresh, target, `Payment ${p.kind} received`, null, { amount_paid_minor: paid, payment_status: payStatus, hold_expires_at: null, confirmed_at: fresh.confirmed_at ?? nowIso() })
    const holds = await store.list('inventory_holds', { filters: [eq('booking_id', b.id), eq('status', 'active')] })
    for (const h of holds) await store.update('inventory_holds', h.id, { status: 'converted', expires_at: null })
    if (b.promotion_id && b.promo_code && !(await store.first('promotion_redemptions', [eq('booking_id', b.id)]))) {
      const promo = await store.get('promotions', b.promotion_id)
      if (promo) {
        await store.update('promotions', promo.id, { redemption_count: promo.redemption_count + 1 })
        await store.insert('promotion_redemptions', { promotion_id: promo.id, booking_id: b.id, user_id: b.user_id, discount_minor: b.discount_minor, created_at: nowIso() })
      }
    }
    await notify({ audience: 'staff', type: 'payment.received', title: `Payment received: ${b.reference}`, body: `${b.guest_name} paid ${(p.amount_minor / 100).toFixed(2)} ${p.currency}`, data: { reference: b.reference } })
    await notify({ userId: b.user_id, audience: 'user', type: 'booking.confirmed', title: 'Booking confirmed', body: `Your booking ${b.reference} is ${target === 'confirmed' ? 'confirmed' : 'secured with your deposit'}.`, data: { reference: b.reference }, email: true })
    return done
  })
}

async function initiatePayment(input: Parameters<Api['initiatePayment']>[0]) {
  await expireHolds()
  const b = await store.first('bookings', [eq('reference', input.reference.trim().toUpperCase())])
  if (!b || !(await authorise(b, { accessToken: input.accessToken }))) throw new ApiError('not_found', 'Booking not found.')
  if (!['awaiting_payment', 'partially_paid', 'confirmed'].includes(b.status)) throw new ApiError('conflict', b.status === 'expired' ? 'This booking’s payment window has expired. Please start a new booking.' : 'This booking cannot accept payment.')
  const outstanding = b.total_minor - b.amount_paid_minor
  if (outstanding <= 0) throw new ApiError('conflict', 'This booking is already fully paid.')
  const amount = input.kind === 'deposit' ? Math.min(b.deposit_minor, outstanding) : outstanding
  if (input.method === 'mpesa' && !/^(\+?254|0)?[17]\d{8}$/.test((input.phone ?? '').replace(/\s/g, ''))) throw new ApiError('validation', 'Enter a valid Kenyan M-Pesa number, e.g. 0712 345 678.')
  // Idempotency: one open payment per booking+kind+amount.
  const idem = `${b.id}:${input.kind}:${amount}`
  const existing = await store.first('payments', [eq('idempotency_key', idem), eq('status', 'pending')])
  const payment = existing ?? (await store.insert('payments', {
    booking_id: b.id, provider: 'sandbox', method: input.method, kind: input.kind, amount_minor: amount, currency: b.currency, status: 'pending', provider_reference: `SBX-${randomToken().slice(0, 10).toUpperCase()}`,
    idempotency_key: idem, failure_reason: null, paid_at: null, expires_at: new Date(Date.now() + 15 * 60_000).toISOString(), recorded_by: null, is_sandbox: true,
  }))
  if (!existing) await store.insert('payment_attempts', { payment_id: payment.id, provider: 'sandbox', status: 'pending', request: { method: input.method, amount }, response: { accepted: true, sandbox: true }, error: null, created_at: nowIso() })
  await store.update('bookings', b.id, { payment_status: 'pending' })
  return {
    payment, redirectUrl: null, isSandbox: true,
    customerInstruction: input.method === 'mpesa' ? 'SANDBOX: no real STK push is sent. Use the buttons below to simulate the customer approving or declining.' : 'SANDBOX: no card is charged. Use the buttons below to simulate the outcome.',
  }
}

async function getPaymentStatus(input: { paymentId: string; reference: string; accessToken?: string | null }) {
  await expireHolds()
  const b = await store.first('bookings', [eq('reference', input.reference.trim().toUpperCase())])
  if (!b || !(await authorise(b, { accessToken: input.accessToken }))) throw new ApiError('not_found', 'Booking not found.')
  let p = await store.get('payments', input.paymentId)
  if (!p || p.booking_id !== b.id) throw new ApiError('not_found', 'Payment not found.')
  if (p.status === 'pending' && p.expires_at && new Date(p.expires_at) < new Date()) p = await store.update('payments', p.id, { status: 'expired' })
  return { status: p.status, payment: p, booking: (await store.get('bookings', b.id))! }
}

export async function receiveSandboxWebhook(evt: { eventId: string; paymentId: string; status: 'succeeded' | 'failed'; signature: string }): Promise<{ accepted: boolean; duplicate: boolean; reason?: string }> {
  const valid = sandboxSignature(evt.eventId, evt.paymentId, evt.status) === evt.signature
  const dup = await store.first('payment_webhook_events', [eq('provider', 'sandbox'), eq('event_id', evt.eventId)])
  if (dup) return { accepted: true, duplicate: true }
  await store.insert('payment_webhook_events', { provider: 'sandbox', event_id: evt.eventId, signature_valid: valid, payload: evt, processed: false, processing_error: valid ? null : 'invalid signature', received_at: nowIso() })
  if (!valid) return { accepted: false, duplicate: false, reason: 'Invalid signature' }
  await applyPaymentResult(evt.paymentId, evt.status, null)
  const row = await store.first('payment_webhook_events', [eq('provider', 'sandbox'), eq('event_id', evt.eventId)])
  if (row) await store.update('payment_webhook_events', row.id, { processed: true })
  return { accepted: true, duplicate: false }
}

async function sandboxResolve(input: { paymentId: string; outcome: 'succeeded' | 'failed' }) {
  const eventId = `${input.paymentId}:${input.outcome}`
  const r = await receiveSandboxWebhook({ eventId, paymentId: input.paymentId, status: input.outcome, signature: sandboxSignature(eventId, input.paymentId, input.outcome) })
  return { duplicate: r.duplicate }
}

// ── cancellation & refunds ───────────────────────────────────────────────────
async function cancelInternal(b: Booking, reason: string, by: string | null, refundMode: 'policy' | 'full' | 'none'): Promise<Booking> {
  return withLock(async () => {
    const fresh = (await store.get('bookings', b.id))!
    if (['cancelled', 'expired', 'refunded'].includes(fresh.status)) throw new ApiError('conflict', 'This booking is already cancelled.')
    await releaseInventory(b.id, 'released')
    const paid = fresh.amount_paid_minor - fresh.amount_refunded_minor
    let refundMinor = 0
    if (paid > 0) {
      if (refundMode === 'full') refundMinor = paid
      else if (refundMode === 'policy') {
        const items = await store.list('booking_items', { filters: [eq('booking_id', b.id)] })
        const policy = await policyFor(fresh, items)
        refundMinor = policy ? evaluateCancellation(policy.rules, startTimestamp(fresh), paid).refundMinor : 0
      }
    }
    const next: BookingStatus = refundMinor > 0 ? 'refund_pending' : 'cancelled'
    // Booking must pass through 'cancelled' to reach refund_pending (transition table).
    let cur = fresh
    if (cur.status !== 'cancelled') cur = await setStatus(cur, 'cancelled', reason, by, { cancelled_at: nowIso(), cancellation_reason: reason })
    if (refundMinor > 0) {
      const pay = (await store.list('payments', { filters: [eq('booking_id', b.id), eq('status', 'succeeded')], order: [{ col: 'paid_at', asc: false }] }))[0]
      if (pay) {
        await store.insert('refunds', { payment_id: pay.id, booking_id: b.id, amount_minor: Math.min(refundMinor, pay.amount_minor), currency: b.currency, reason, status: 'requested', provider_reference: null, requested_by: by, approved_by: null, processed_at: null, failure_reason: null })
        cur = await setStatus(cur, next, 'Refund requested', by, { payment_status: 'refund_pending' })
      }
    }
    await notify({ userId: b.user_id, audience: 'user', type: 'booking.cancelled', title: 'Booking cancelled', body: `Booking ${b.reference} has been cancelled.`, data: { reference: b.reference }, email: true })
    await notify({ audience: 'staff', type: 'booking.cancelled', title: `Booking cancelled: ${b.reference}`, body: reason, data: { reference: b.reference } })
    return cur
  })
}

async function requestCancellation(input: { reference: string; accessToken?: string | null; reason: string }) {
  const d = await getBooking(input.reference, { accessToken: input.accessToken })
  if (!d) throw new ApiError('not_found', 'Booking not found.')
  const b = d.booking
  if (!['awaiting_payment', 'pending', 'confirmed', 'partially_paid'].includes(b.status)) throw new ApiError('conflict', 'This booking can no longer be cancelled online.')
  if (b.amount_paid_minor === 0) {
    const nb = await cancelInternal(b, input.reason || 'Cancelled by guest', currentDemoUserId(), 'none')
    return { booking: nb, refundEstimateMinor: 0, autoCancelled: true }
  }
  const nb = await store.update('bookings', b.id, { cancellation_requested_at: nowIso(), cancellation_reason: input.reason })
  await notify({ audience: 'staff', type: 'booking.cancellation_requested', title: `Cancellation requested: ${b.reference}`, body: input.reason || 'No reason given', data: { reference: b.reference } })
  return { booking: nb, refundEstimateMinor: d.refundEstimateMinor, autoCancelled: false }
}

// ── admin ────────────────────────────────────────────────────────────────────
const admin: Api['admin'] = {
  async confirmBooking(id, note) {
    const uid = await requirePermission('bookings.write')
    const b = await store.get('bookings', id); if (!b) throw new ApiError('not_found', 'Booking not found.')
    const nb = await setStatus(b, 'confirmed', note ?? 'Confirmed by staff', uid, { confirmed_at: nowIso(), hold_expires_at: null })
    for (const h of await store.list('inventory_holds', { filters: [eq('booking_id', id), eq('status', 'active')] })) await store.update('inventory_holds', h.id, { status: 'converted', expires_at: null })
    await audit('booking.confirm', 'bookings', id)
    await notify({ userId: b.user_id, audience: 'user', type: 'booking.confirmed', title: 'Booking confirmed', body: `Booking ${b.reference} is confirmed.`, data: { reference: b.reference }, email: true })
    return nb
  },
  async completeBooking(id) {
    const uid = await requirePermission('bookings.write')
    const b = await store.get('bookings', id); if (!b) throw new ApiError('not_found', 'Booking not found.')
    const nb = await setStatus(b, 'completed', 'Marked completed', uid)
    await audit('booking.complete', 'bookings', id)
    return nb
  },
  async cancelBooking(id, input) {
    const uid = await requirePermission('bookings.cancel')
    const b = await store.get('bookings', id); if (!b) throw new ApiError('not_found', 'Booking not found.')
    const nb = await cancelInternal(b, input.reason, uid, input.refund)
    await audit('booking.cancel', 'bookings', id, input)
    return nb
  },
  async modifyBooking(id, input) {
    const uid = await requirePermission('bookings.write')
    const nb = await store.update('bookings', id, input)
    await audit('booking.modify', 'bookings', id, input)
    await history(id, nb.status, nb.status, 'Details modified by staff', uid)
    return nb
  },
  async recordManualPayment(bookingId, input) {
    const uid = await requirePermission('payments.read') // finance + super admin hold payments.read; writes also need refund-level trust
    if (!can(await currentRoles(), 'bookings.write') && !can(await currentRoles(), 'payments.refund')) throw new ApiError('forbidden', 'You do not have permission to record payments.')
    const b = await store.get('bookings', bookingId); if (!b) throw new ApiError('not_found', 'Booking not found.')
    if (input.amountMinor <= 0 || input.amountMinor > b.total_minor - b.amount_paid_minor) throw new ApiError('validation', 'Amount must be between 0 and the outstanding balance.')
    const p = await store.insert('payments', { booking_id: bookingId, provider: 'manual', method: input.method, kind: 'manual', amount_minor: input.amountMinor, currency: b.currency, status: 'pending', provider_reference: input.reference ?? null, idempotency_key: `manual:${bookingId}:${crypto.randomUUID()}`, failure_reason: null, paid_at: null, expires_at: null, recorded_by: uid, is_sandbox: false })
    await audit('payment.manual', 'payments', p.id, input)
    return applyPaymentResult(p.id, 'succeeded', input.reference ?? null)
  },
  async requestRefund({ paymentId, amountMinor, reason }) {
    const uid = await requirePermission('payments.refund')
    const p = await store.get('payments', paymentId); if (!p || p.status !== 'succeeded') throw new ApiError('validation', 'Only successful payments can be refunded.')
    const prior = (await store.list('refunds', { filters: [eq('payment_id', paymentId)] })).filter((r) => r.status !== 'rejected' && r.status !== 'failed').reduce((s, r) => s + r.amount_minor, 0)
    if (amountMinor <= 0 || prior + amountMinor > p.amount_minor) throw new ApiError('validation', 'Refund exceeds the amount available to refund.')
    const r = await store.insert('refunds', { payment_id: paymentId, booking_id: p.booking_id, amount_minor: amountMinor, currency: p.currency, reason, status: 'requested', provider_reference: null, requested_by: uid, approved_by: null, processed_at: null, failure_reason: null })
    const b = (await store.get('bookings', p.booking_id))!
    await store.update('bookings', b.id, { payment_status: 'refund_pending' })
    await audit('refund.request', 'refunds', r.id, { amountMinor, reason })
    return r
  },
  async reviewRefund(id, { approve, note }) {
    const uid = await requirePermission('payments.refund')
    const r = await store.get('refunds', id); if (!r || r.status !== 'requested') throw new ApiError('conflict', 'Only requested refunds can be reviewed.')
    const nr = await store.update('refunds', id, { status: approve ? 'approved' : 'rejected', approved_by: uid, failure_reason: approve ? null : note ?? 'Rejected' })
    await audit(approve ? 'refund.approve' : 'refund.reject', 'refunds', id, { note })
    if (!approve) {
      const b = (await store.get('bookings', r.booking_id))!
      await store.update('bookings', b.id, { payment_status: derivePaymentStatus({ totalMinor: b.total_minor, paidMinor: b.amount_paid_minor, refundedMinor: b.amount_refunded_minor, hasPendingPayment: false, hasPendingRefund: false }) })
    }
    return nr
  },
  async processRefund(id) {
    const uid = await requirePermission('payments.refund')
    return withLock(async () => {
      const r = await store.get('refunds', id); if (!r || r.status !== 'approved') throw new ApiError('conflict', 'Only approved refunds can be processed.')
      // Sandbox provider completes instantly; a real provider would return 'processing' and complete via webhook.
      const nr = await store.update('refunds', id, { status: 'completed', processed_at: nowIso(), provider_reference: `SBXR-${randomToken().slice(0, 8).toUpperCase()}` })
      const b = (await store.get('bookings', r.booking_id))!
      const refunded = b.amount_refunded_minor + r.amount_minor
      const stillPending = (await store.list('refunds', { filters: [eq('booking_id', b.id), inList('status', ['requested', 'approved', 'processing'])] })).length > 0
      const payStatus = derivePaymentStatus({ totalMinor: b.total_minor, paidMinor: b.amount_paid_minor, refundedMinor: refunded, hasPendingPayment: false, hasPendingRefund: stillPending })
      const fully = refunded >= b.amount_paid_minor
      let nb = await store.update('bookings', b.id, { amount_refunded_minor: refunded, payment_status: payStatus })
      if (fully && nb.status === 'refund_pending') nb = await setStatus(nb, 'refunded', 'Refund completed', uid)
      else if (!stillPending && nb.status === 'refund_pending') nb = await setStatus(nb, 'cancelled', 'Partial refund completed', uid)
      await audit('refund.process', 'refunds', id)
      await notify({ userId: b.user_id, audience: 'user', type: 'refund.processed', title: 'Refund processed', body: `Your refund for ${b.reference} has been processed.`, data: { reference: b.reference }, email: true })
      return nr
    })
  },
  async reconcilePayments() {
    await requirePermission('payments.read')
    const pending = await store.list('payments', { filters: [eq('status', 'pending')] })
    const mismatches = pending.filter((p) => p.expires_at && new Date(p.expires_at) < new Date()).map((p) => ({ paymentId: p.id, local: 'pending', provider: 'expired (sandbox)' }))
    return { checked: pending.length, mismatches }
  },
  async publishContent(key) {
    const uid = await requirePermission('content.write')
    const draft = await store.first('site_content', [eq('key', key), eq('status', 'draft')])
    if (!draft) throw new ApiError('not_found', 'There is no draft to publish.')
    const pub = await store.first('site_content', [eq('key', key), eq('status', 'published')])
    const now = nowIso()
    if (pub) await store.update('site_content', pub.id, { content: draft.content, published_at: now, updated_by: uid, updated_at: now })
    else await store.insert('site_content', { key, status: 'published', content: draft.content, published_at: now, updated_by: uid, updated_at: now })
    await store.remove('site_content', draft.id)
    await audit('content.publish', 'site_content', key)
  },
  async discardDraftContent(key) {
    await requirePermission('content.write')
    await store.removeWhere('site_content', [eq('key', key), eq('status', 'draft')])
  },
  async setStaffRoles(userId, roles) {
    await requirePermission('staff.manage')
    await store.removeWhere('user_roles', [eq('user_id', userId)])
    for (const role of roles) await store.insert('user_roles', { user_id: userId, role, granted_by: currentDemoUserId(), created_at: nowIso() })
    await audit('staff.set_roles', 'user_roles', userId, { roles })
  },
  async inviteStaff({ email, fullName, roles }) {
    await requirePermission('staff.manage')
    const existing = await store.first('profiles', [eq('email', email.trim().toLowerCase())])
    const id = existing?.id ?? crypto.randomUUID()
    if (!existing) await store.insert('profiles', { id, email: email.trim().toLowerCase(), full_name: fullName, phone: null, country: null, avatar_path: null, marketing_opt_in: false, created_at: nowIso(), updated_at: nowIso() })
    await admin.setStaffRoles(id, roles)
    // In demo mode there is no email provider: the invite cannot be delivered. Be explicit.
  },
}

export const demoApi: Api = {
  quote,
  async accommodationCalendar({ accommodationId, from, to }) {
    await expireHolds()
    const [units, holds, blocks] = await Promise.all([store.list('accommodation_units', { filters: [eq('accommodation_id', accommodationId)] }), store.list('inventory_holds'), store.list('unit_blocks')])
    return nightlyAvailability(units, accommodationId, from, to, holds.filter((h) => h.unit_id != null) as never, blocks)
  },
  async checkAvailability(req) { await expireHolds(); return checkAvailabilityNow(req) },
  createBooking,
  getBooking,
  async releaseHold(reference, auth) {
    const d = await getBooking(reference, auth)
    if (!d || d.booking.status !== 'awaiting_payment') return
    await withLock(async () => {
      await releaseInventory(d.booking.id, 'released')
      await setStatus(d.booking, 'cancelled', 'Abandoned before payment', currentDemoUserId(), { cancelled_at: nowIso(), hold_expires_at: null })
    })
  },
  initiatePayment,
  getPaymentStatus,
  sandboxResolve,
  requestCancellation,
  admin,
}

export { permissionsFor, addDays }
