// DEMO-ONLY operational data: sample accounts, bookings and payments so the admin dashboard, customer
// portal and reports have something real to show in demo mode. Never emitted to SQL seeds.
import { addDays, nightsBetween, toISODate } from '@shared/dates.ts'
import { computeQuote } from '@shared/pricing.ts'
import { generateReference } from '@shared/reference.ts'
import { accommodationSource, pricingSettingsFrom } from '@/services/engine/context'
import type { AppRole } from '@shared/types.ts'
import type { SeedData } from './seed'
import { fid } from './seed'
import type { Tables } from '@/types/db'

export interface DemoAccount { id: string; email: string; password: string; full_name: string; roles: AppRole[] }

export const DEMO_ACCOUNTS: DemoAccount[] = [
  { id: fid(25, 1), email: 'customer@demo.fairytail.test', password: 'demo1234', full_name: 'Amina Demo', roles: [] },
  { id: fid(25, 2), email: 'admin@demo.fairytail.test', password: 'demo1234', full_name: 'Super Admin (Demo)', roles: ['super_admin'] },
  { id: fid(25, 3), email: 'manager@demo.fairytail.test', password: 'demo1234', full_name: 'Resort Manager (Demo)', roles: ['resort_manager'] },
  { id: fid(25, 4), email: 'reservations@demo.fairytail.test', password: 'demo1234', full_name: 'Reservations Officer (Demo)', roles: ['reservations_officer'] },
  { id: fid(25, 5), email: 'finance@demo.fairytail.test', password: 'demo1234', full_name: 'Finance Officer (Demo)', roles: ['finance_officer'] },
  { id: fid(25, 6), email: 'content@demo.fairytail.test', password: 'demo1234', full_name: 'Content Manager (Demo)', roles: ['content_manager'] },
]

function rng(seed: number) {
  let a = seed
  return () => { a = (a * 1664525 + 1013904223) % 4294967296; return a / 4294967296 }
}
const FIRST = ['Amina', 'Brian', 'Cynthia', 'David', 'Esther', 'Farid', 'Grace', 'Hassan', 'Irene', 'James', 'Kendi', 'Liam', 'Mercy', 'Noah', 'Olivia', 'Peter', 'Queen', 'Ruth', 'Samuel', 'Tabitha']
const LAST = ['Demo', 'Sample', 'Example', 'Test']

export function buildDemoOperations(base: Date, seed: SeedData): Partial<SeedData> {
  const r = rng(42)
  const nowIso = base.toISOString()
  const today = toISODate(base)
  const settings = pricingSettingsFrom(seed.business_settings ?? [])
  const accs = seed.accommodations ?? []
  const plans = seed.rate_plans ?? []
  const seasonal = seed.seasonal_rates ?? []
  const units = seed.accommodation_units ?? []
  const exps = seed.experiences ?? []
  const sessions = seed.experience_sessions ?? []
  const pkgs = seed.packages ?? []
  const deps = seed.package_departures ?? []

  const out: { [K in keyof Tables]?: Tables[K][] } = {
    profiles: [], user_roles: [], bookings: [], booking_items: [], booking_guests: [], booking_status_history: [], inventory_holds: [], payments: [], refunds: [],
    favourites: [], notifications: [], dining_reservations: [], enquiries: [], event_enquiries: [], promotion_redemptions: [], audit_logs: [], payment_attempts: [], payment_webhook_events: [], unit_blocks: [],
  }
  for (const a of DEMO_ACCOUNTS) {
    out.profiles!.push({ id: a.id, email: a.email, full_name: a.full_name, phone: null, country: 'KE', avatar_path: null, marketing_opt_in: false, created_at: nowIso, updated_at: nowIso })
    for (const role of a.roles) out.user_roles!.push({ user_id: a.id, role, granted_by: null, created_at: nowIso })
  }
  const customer = DEMO_ACCOUNTS[0]
  let n = 0
  const usedRefs = new Set<string>()
  const ref = () => { let x: string; do { x = generateReference((len) => Uint8Array.from({ length: len }, () => Math.floor(r() * 256))) } while (usedRefs.has(x)); usedRefs.add(x); return x }

  const make = (offsetCreated: number, category: 'accommodation' | 'experience' | 'package', i: number) => {
    n++
    const created = `${addDays(today, offsetCreated)}T${String(8 + Math.floor(r() * 10)).padStart(2, '0')}:15:00.000Z`
    const createdDate = new Date(created)
    const name = `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`
    const adults = 1 + Math.floor(r() * 3)
    const children = r() < 0.25 ? 1 : 0
    const mine = n % 6 === 0 // some belong to the demo customer
    let quoteRes
    let items: Omit<Tables['booking_items'], never>[] = []
    let start: string
    let end: string | null = null
    const bookingId = fid(26, n)
    const holds: Tables['inventory_holds'][] = []

    if (category === 'accommodation') {
      const acc = accs[i % accs.length]
      const nights = 1 + Math.floor(r() * 4)
      start = addDays(today, offsetCreated + 5 + Math.floor(r() * 40))
      end = addDays(start, nights)
      const src = accommodationSource(acc, plans, seasonal)!
      const a = Math.min(adults, acc.max_guests)
      quoteRes = computeQuote({ category, accommodationId: acc.id, checkIn: start, checkOut: end, adults: a, children: 0, rooms: 1 }, { settings, now: createdDate, accommodation: src })
      const accUnits = units.filter((u) => u.accommodation_id === acc.id)
      const unit = accUnits[n % accUnits.length]
      items = [{ id: fid(26, n * 10 + 1), booking_id: bookingId, kind: 'accommodation_unit', accommodation_id: acc.id, unit_id: unit.id, experience_id: null, session_id: null, package_id: null, departure_id: null, extra_id: null, start_date: start, end_date: end, quantity: 1, adults: a, children: 0, unit_price_minor: 0, total_minor: 0, description: `${acc.name} · ${nights} night${nights > 1 ? 's' : ''}` }]
      holds.push({ id: fid(26, n * 10 + 2), booking_id: bookingId, kind: 'unit', unit_id: unit.id, session_id: null, departure_id: null, start_date: start, end_date: end, quantity: 1, status: 'converted', expires_at: null, created_at: created })
    } else if (category === 'experience') {
      const x = exps[i % exps.length]
      const ss = sessions.filter((s) => s.experience_id === x.id)
      const s = ss[n % ss.length]
      start = s.starts_at.slice(0, 10)
      // past bookings use a date-shifted pseudo session
      const people = Math.max(x.min_participants, adults + children)
      quoteRes = computeQuote({ category, experienceId: x.id, sessionId: s.id, adults: Math.max(1, people - children), children }, { settings, now: new Date(`${addDays(start, -3)}T00:00:00Z`), experience: x, session: s })
      items = [{ id: fid(26, n * 10 + 1), booking_id: bookingId, kind: 'experience_session', accommodation_id: null, unit_id: null, experience_id: x.id, session_id: s.id, package_id: null, departure_id: null, extra_id: null, start_date: start, end_date: null, quantity: people, adults: Math.max(1, people - children), children, unit_price_minor: x.price_minor, total_minor: 0, description: x.name }]
    } else {
      const p = pkgs[i % pkgs.length]
      const ds = deps.filter((d) => d.package_id === p.id)
      const d = ds[n % ds.length]
      start = d.departs_on
      end = d.returns_on
      const people = Math.max(p.min_travellers, adults)
      quoteRes = computeQuote({ category, packageId: p.id, departureId: d.id, adults: people, children: 0 }, { settings, now: new Date(`${addDays(start, -30)}T00:00:00Z`), pkg: p, departure: d })
      items = [{ id: fid(26, n * 10 + 1), booking_id: bookingId, kind: 'package_departure', accommodation_id: null, unit_id: null, experience_id: null, session_id: null, package_id: p.id, departure_id: d.id, extra_id: null, start_date: start, end_date: end, quantity: people, adults: people, children: 0, unit_price_minor: p.price_per_person_minor, total_minor: 0, description: p.name }]
    }
    if (!quoteRes.ok) { n--; return }
    const q = quoteRes.quote
    items[0].total_minor = q.subtotal_minor
    items[0].unit_price_minor = Math.round(q.subtotal_minor / Math.max(1, items[0].quantity))

    // status mix
    const pastStart = start < today
    const roll = r()
    let status: Tables['bookings']['status']
    let paid = 0
    let refunded = 0
    if (pastStart) {
      if (roll < 0.78) { status = 'completed'; paid = q.total_minor }
      else if (roll < 0.9) { status = 'cancelled'; paid = 0 }
      else { status = 'refunded'; paid = q.deposit_minor; refunded = paid }
    } else if (roll < 0.55) { status = 'confirmed'; paid = q.total_minor }
    else if (roll < 0.8 && q.deposit_applied) { status = 'partially_paid'; paid = q.deposit_minor }
    else if (roll < 0.9) { status = 'awaiting_payment'; paid = 0 }
    else { status = 'cancelled'; paid = 0 }
    if (status === 'awaiting_payment' && offsetCreated < -1) status = 'expired'
    const paymentStatus: Tables['bookings']['payment_status'] =
      refunded > 0 ? 'refunded' : paid >= q.total_minor ? 'paid' : paid > 0 ? 'partially_paid' : status === 'awaiting_payment' ? 'pending' : 'unpaid'

    const row: Tables['bookings'] = {
      id: bookingId, reference: ref(), user_id: mine ? customer.id : null, category, status, payment_status: paymentStatus,
      guest_name: mine ? customer.full_name : name, guest_email: mine ? customer.email : `${name.split(' ')[0].toLowerCase()}@example.test`, guest_phone: '+254 700 000 000',
      currency: q.currency, subtotal_minor: q.subtotal_minor, discount_minor: q.discount_minor, service_charge_minor: q.service_charge_minor, tax_minor: q.tax_minor, total_minor: q.total_minor,
      deposit_minor: q.deposit_minor, amount_paid_minor: paid, amount_refunded_minor: refunded, promotion_id: null, promo_code: null, special_requests: n % 7 === 0 ? 'Celebrating an anniversary — a quiet table would be lovely.' : null,
      price_breakdown: q, start_date: start, end_date: end, hold_expires_at: null, access_token_hash: null, cancellation_requested_at: null,
      cancelled_at: status === 'cancelled' || status === 'refunded' ? created : null, cancellation_reason: status === 'cancelled' ? 'Change of plans (demo)' : null,
      confirmed_at: ['confirmed', 'partially_paid', 'completed', 'refunded'].includes(status) ? created : null, created_at: created, updated_at: created,
    }
    out.bookings!.push(row)
    out.booking_items!.push(...items)
    if (status !== 'cancelled' && status !== 'expired' && status !== 'refunded') out.inventory_holds!.push(...holds)
    out.booking_guests!.push({ id: fid(26, n * 10 + 3), booking_id: bookingId, full_name: row.guest_name, age_group: 'adult', is_lead: true, email: row.guest_email, phone: row.guest_phone, notes: null })
    const hist: [Tables['bookings']['status'] | null, Tables['bookings']['status']][] = [[null, 'pending'], ['pending', 'awaiting_payment']]
    if (status !== 'awaiting_payment') hist.push(['awaiting_payment', status === 'completed' ? 'confirmed' : status])
    if (status === 'completed') hist.push(['confirmed', 'completed'])
    hist.forEach(([from, to], k) => out.booking_status_history!.push({ id: fid(26, n * 10 + 4 + k), booking_id: bookingId, from_status: from, to_status: to, note: null, changed_by: null, created_at: created }))
    if (paid > 0) {
      const pid = fid(27, n)
      const provider = n % 3 === 0 ? 'card' : 'mpesa'
      out.payments!.push({ id: pid, booking_id: bookingId, provider, method: provider, kind: paid >= q.total_minor ? 'full' : 'deposit', amount_minor: paid, currency: q.currency, status: 'succeeded', provider_reference: `SBX${String(n).padStart(6, '0')}`, idempotency_key: `demo-${n}`, failure_reason: null, paid_at: created, expires_at: null, recorded_by: null, is_sandbox: true, created_at: created, updated_at: created })
      if (refunded > 0) out.refunds!.push({ id: fid(28, n), payment_id: pid, booking_id: bookingId, amount_minor: refunded, currency: q.currency, reason: 'Cancelled within policy (demo)', status: 'completed', provider_reference: `SBXR${n}`, requested_by: null, approved_by: null, processed_at: created, failure_reason: null, created_at: created, updated_at: created })
    }
    void nightsBetween
  }
  // ~75 historic + ~25 recent bookings, spread over ~100 days
  for (let k = 0; k < 90; k++) make(-Math.floor(r() * 95) - 1, (['accommodation', 'accommodation', 'experience', 'package'] as const)[k % 4], k)
  for (let k = 0; k < 18; k++) make(-Math.floor(r() * 3), (['accommodation', 'experience', 'package'] as const)[k % 3], k + 100)

  // a few operational rows for admin inboxes
  out.enquiries!.push(
    { id: fid(28, 1001), kind: 'general', name: 'Demo Enquirer', email: 'enquiry@example.test', phone: null, subject: 'Pets in the Garden Loft', message: 'Can we bring a small dog?', status: 'new', handled_by: null, created_at: nowIso, updated_at: nowIso },
    { id: fid(28, 1002), kind: 'custom_getaway', name: 'Sample Group', email: 'group@example.test', phone: null, subject: 'Friends’ reunion, 12 people', message: 'We would like a custom 3-night itinerary in March.', status: 'in_progress', handled_by: null, created_at: nowIso, updated_at: nowIso },
  )
  out.event_enquiries!.push({ id: fid(28, 1101), event_id: seed.events?.[0]?.id ?? null, name: 'Wedding Demo', email: 'wedding@example.test', phone: null, event_type: 'wedding', event_date: addDays(today, 150), guests: 120, message: 'Looking for a garden ceremony and marquee reception.', status: 'new', assigned_to: null, created_at: nowIso, updated_at: nowIso })
  out.dining_reservations!.push({ id: fid(28, 1201), user_id: null, name: 'Table Demo', email: 'table@example.test', phone: null, reservation_date: addDays(today, 2), reservation_time: '19:00', party_size: 4, occasion: 'Birthday', notes: 'One vegetarian guest.', status: 'requested', created_at: nowIso, updated_at: nowIso })
  out.favourites!.push({ user_id: customer.id, kind: 'accommodation', item_id: accs[0].id, created_at: nowIso }, { user_id: customer.id, kind: 'experience', item_id: exps[0].id, created_at: nowIso })
  return out as Partial<SeedData>
}
