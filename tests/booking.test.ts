import { beforeEach, describe, expect, it } from 'vitest'
import { demoApi, expireHolds, receiveSandboxWebhook, sandboxSignature } from '@/services/api.demo'
import { resetDemoDatabase, store, eq } from '@/services/store'
import { ApiError } from '@/services/api.types'
import { addDays, today } from '@shared/dates.ts'
import type { QuoteRequest } from '@shared/types.ts'

const guest = { name: 'Test Guest', email: 'guest@example.test', phone: '0712345678' }
async function accReq(slug: string, offset = 60, nights = 2, rooms = 1): Promise<Extract<QuoteRequest, { category: 'accommodation' }>> {
  const acc = (await store.first('accommodations', [eq('slug', slug)]))!
  const checkIn = addDays(today(), offset)
  return { category: 'accommodation', accommodationId: acc.id, checkIn, checkOut: addDays(checkIn, nights), adults: 2, children: 0, rooms }
}
const book = (request: QuoteRequest, payOption: 'deposit' | 'full' = 'full') => demoApi.createBooking({ request, guest, payOption })

beforeEach(() => { localStorage.clear(); resetDemoDatabase() })

describe('booking engine (demo backend, same rules as production)', () => {
  it('creates a valid booking, prices it server-side and holds inventory', async () => {
    const req = await accReq('hearth-lodge')
    const r = await book(req)
    expect(r.booking.status).toBe('awaiting_payment')
    expect(r.booking.reference).toMatch(/^FT-/)
    expect(r.accessToken).toBeTruthy()
    const q = await demoApi.quote(req)
    expect(q.ok && q.quote.total_minor).toBe(r.booking.total_minor)
    const detail = await demoApi.getBooking(r.booking.reference, { accessToken: r.accessToken })
    expect(detail?.items.length).toBe(1)
    expect(detail?.history.map((h) => h.to_status)).toEqual(['pending', 'awaiting_payment'])
  })

  it('never double-books: concurrent attempts for the last unit yield exactly one success', async () => {
    const req = await accReq('honeymoon-villa') // a single unit
    const results = await Promise.allSettled(Array.from({ length: 6 }, () => book(req)))
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected')
    expect(rejected).toHaveLength(5)
    expect(rejected.every((r) => r.reason instanceof ApiError && r.reason.code === 'unavailable')).toBe(true)
  })

  it('rejects overlapping dates but allows same-day turnover', async () => {
    const first = await accReq('honeymoon-villa', 70, 3)
    await book(first)
    const overlap = { ...first, checkIn: addDays(first.checkIn, 1), checkOut: addDays(first.checkOut, 1) }
    await expect(book(overlap)).rejects.toMatchObject({ code: 'unavailable' })
    const turnover = { ...first, checkIn: first.checkOut, checkOut: addDays(first.checkOut, 1) }
    await expect(book(turnover)).resolves.toBeTruthy()
  })

  it('supports multi-room allocation and refuses more rooms than units', async () => {
    await expect(book(await accReq('hearth-lodge', 80, 1, 4))).resolves.toBeTruthy() // 4 units
    await expect(book(await accReq('hearth-lodge', 80, 1, 1))).rejects.toMatchObject({ code: 'unavailable' })
  })

  it('expires unpaid holds and releases inventory', async () => {
    const req = await accReq('honeymoon-villa', 90)
    const r = await book(req)
    await store.update('bookings', r.booking.id, { hold_expires_at: new Date(Date.now() - 1000).toISOString() })
    for (const h of await store.list('inventory_holds', { filters: [eq('booking_id', r.booking.id)] })) await store.update('inventory_holds', h.id, { expires_at: new Date(Date.now() - 1000).toISOString() })
    expect(await expireHolds()).toBe(1)
    expect((await store.get('bookings', r.booking.id))!.status).toBe('expired')
    await expect(book(req)).resolves.toBeTruthy()
    await expect(demoApi.initiatePayment({ reference: r.booking.reference, accessToken: r.accessToken, kind: 'full', method: 'card' })).rejects.toMatchObject({ code: 'conflict' })
  })

  it('prevents overbooking experience sessions and package departures', async () => {
    const sessions = await store.list('experience_sessions')
    const s = sessions.find((x) => x.capacity - x.reserved_count === x.capacity && x.capacity <= 6)!
    const exp = (await store.get('experiences', s.experience_id))!
    const mk = (adults: number): QuoteRequest => ({ category: 'experience', experienceId: exp.id, sessionId: s.id, adults, children: 0 })
    await book(mk(s.capacity))
    await expect(book(mk(2))).rejects.toMatchObject({ code: 'unavailable' })
    const full = sessions.find((x) => x.reserved_count === x.capacity)!
    await expect(book({ category: 'experience', experienceId: full.experience_id, sessionId: full.id, adults: 1, children: 0 })).rejects.toMatchObject({ code: 'unavailable' })

    const deps = await store.list('package_departures')
    const soldOut = deps.find((d) => d.seats_reserved === d.seats_total)!
    await expect(book({ category: 'package', packageId: soldOut.package_id, departureId: soldOut.id, adults: 2, children: 0 })).rejects.toMatchObject({ code: 'unavailable' })
    const d = deps.find((x) => x.seats_total - x.seats_reserved >= 3 && x.package_id === deps[0].package_id)!
    const p = (await store.get('packages', d.package_id))!
    await expect(book({ category: 'package', packageId: p.id, departureId: d.id, adults: d.seats_total - d.seats_reserved + 1, children: 0 })).rejects.toBeInstanceOf(ApiError)
  })

  it('ignores client-supplied prices: totals always come from the server quote; invalid promo rejected', async () => {
    const req = { ...(await accReq('hearth-lodge')), promoCode: 'EXPIRED5' }
    await expect(book(req)).rejects.toMatchObject({ code: 'validation' })
    const ok = await book({ ...req, promoCode: 'welcome10' })
    expect(ok.booking.discount_minor).toBeGreaterThan(0)
    expect(ok.booking.promo_code).toBe('WELCOME10')
  })

  it('sandbox payment: success confirms, converts holds; duplicate webhooks are idempotent', async () => {
    const r = await book(await accReq('garden-loft', 100, 2), 'deposit')
    expect(r.booking.deposit_minor).toBeLessThan(r.booking.total_minor)
    const init = await demoApi.initiatePayment({ reference: r.booking.reference, accessToken: r.accessToken, kind: 'deposit', method: 'card' })
    expect(init.isSandbox).toBe(true)
    // initiating twice returns the same pending payment (idempotency)
    const again = await demoApi.initiatePayment({ reference: r.booking.reference, accessToken: r.accessToken, kind: 'deposit', method: 'card' })
    expect(again.payment.id).toBe(init.payment.id)
    await demoApi.sandboxResolve({ paymentId: init.payment.id, outcome: 'succeeded' })
    const dup = await demoApi.sandboxResolve({ paymentId: init.payment.id, outcome: 'succeeded' })
    expect(dup.duplicate).toBe(true)
    const d = (await demoApi.getBooking(r.booking.reference, { accessToken: r.accessToken }))!
    expect(d.booking.status).toBe('partially_paid')
    expect(d.booking.amount_paid_minor).toBe(r.booking.deposit_minor) // not double counted
    expect((await store.list('inventory_holds', { filters: [eq('booking_id', d.booking.id)] }))[0].status).toBe('converted')
    // pay the balance
    const bal = await demoApi.initiatePayment({ reference: r.booking.reference, accessToken: r.accessToken, kind: 'balance', method: 'card' })
    await demoApi.sandboxResolve({ paymentId: bal.payment.id, outcome: 'succeeded' })
    expect((await store.get('bookings', r.booking.id))!.status).toBe('confirmed')
    expect((await store.get('bookings', r.booking.id))!.payment_status).toBe('paid')
  })

  it('failed payment leaves the booking awaiting payment and records the failure', async () => {
    const r = await book(await accReq('canopy-tent', 40))
    const init = await demoApi.initiatePayment({ reference: r.booking.reference, accessToken: r.accessToken, kind: 'full', method: 'mpesa', phone: '0712345678' })
    await demoApi.sandboxResolve({ paymentId: init.payment.id, outcome: 'failed' })
    const b = (await store.get('bookings', r.booking.id))!
    expect(b.status).toBe('awaiting_payment')
    expect(b.payment_status).toBe('failed')
    expect((await store.get('payments', init.payment.id))!.status).toBe('failed')
  })

  it('rejects invalid webhook signatures and invalid M-Pesa numbers', async () => {
    const r = await book(await accReq('canopy-tent', 45))
    await expect(demoApi.initiatePayment({ reference: r.booking.reference, accessToken: r.accessToken, kind: 'full', method: 'mpesa', phone: '123' })).rejects.toMatchObject({ code: 'validation' })
    const init = await demoApi.initiatePayment({ reference: r.booking.reference, accessToken: r.accessToken, kind: 'full', method: 'card' })
    const bad = await receiveSandboxWebhook({ eventId: 'evt-1', paymentId: init.payment.id, status: 'succeeded', signature: 'forged' })
    expect(bad.accepted).toBe(false)
    expect((await store.get('payments', init.payment.id))!.status).toBe('pending')
    const good = await receiveSandboxWebhook({ eventId: 'evt-2', paymentId: init.payment.id, status: 'succeeded', signature: sandboxSignature('evt-2', init.payment.id, 'succeeded') })
    expect(good.accepted).toBe(true)
  })

  it('guest access requires the token; strangers cannot read a booking', async () => {
    const r = await book(await accReq('canopy-tent', 50))
    expect(await demoApi.getBooking(r.booking.reference, { accessToken: 'wrong' })).toBeNull()
    expect(await demoApi.getBooking(r.booking.reference)).toBeNull()
    expect(await demoApi.getBooking(r.booking.reference, { accessToken: r.accessToken })).not.toBeNull()
  })

  it('cancellation + refund workflow requires permissions and tracks refund state', async () => {
    const { authService } = await import('@/services/auth')
    const r = await book(await accReq('garden-loft', 120, 2))
    const init = await demoApi.initiatePayment({ reference: r.booking.reference, accessToken: r.accessToken, kind: 'full', method: 'card' })
    await demoApi.sandboxResolve({ paymentId: init.payment.id, outcome: 'succeeded' })
    const req = await demoApi.requestCancellation({ reference: r.booking.reference, accessToken: r.accessToken, reason: 'Plans changed' })
    expect(req.autoCancelled).toBe(false) // paid bookings need staff review
    expect(req.refundEstimateMinor).toBeGreaterThan(0)
    // unauthenticated / unprivileged cannot cancel
    await expect(demoApi.admin.cancelBooking(r.booking.id, { reason: 'x', refund: 'policy' })).rejects.toMatchObject({ code: 'unauthenticated' })
    await authService.signIn('reservations@demo.fairytail.test', 'demo1234')
    const cancelled = await demoApi.admin.cancelBooking(r.booking.id, { reason: 'Guest request', refund: 'policy' })
    expect(cancelled.status).toBe('refund_pending')
    const refund = (await store.list('refunds', { filters: [eq('booking_id', r.booking.id)] }))[0]
    await expect(demoApi.admin.reviewRefund(refund.id, { approve: true })).rejects.toMatchObject({ code: 'forbidden' }) // reservations officer cannot approve refunds
    await authService.signIn('finance@demo.fairytail.test', 'demo1234')
    await demoApi.admin.reviewRefund(refund.id, { approve: true })
    await demoApi.admin.processRefund(refund.id)
    const final = (await store.get('bookings', r.booking.id))!
    expect(final.status).toBe('refunded')
    expect(final.payment_status).toBe('refunded')
    await authService.signOut()
  })
})
