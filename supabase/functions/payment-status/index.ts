import { adminClient } from '../_shared/clients.ts'
import { loadAuthorisedBooking, publicBooking } from '../_shared/bookingAccess.ts'
import { HttpError, readJson, serve, str } from '../_shared/http.ts'
import { getProvider } from '../_shared/payments/registry.ts'

// POST { paymentId, reference, accessToken? } → { status, payment, booking }. Handles delayed confirmations by
// asking the provider (queryStatus) when a payment is still pending, and expires stale pending payments.
serve(async (req) => {
  const body = await readJson(req)
  const db = adminClient()
  const found = await loadAuthorisedBooking(db, req, str(body.reference, 20), str(body.accessToken, 200) || null)
  if (!found) throw new HttpError('not_found', 'Booking not found.')
  let { data: p } = await db.from('payments').select('*').eq('id', str(body.paymentId, 50)).eq('booking_id', found.booking.id).maybeSingle()
  if (!p) throw new HttpError('not_found', 'Payment not found.')
  if (p.status === 'pending') {
    const provider = getProvider(p.provider)
    if (provider.queryStatus && p.provider_reference) {
      const parsed = await provider.queryStatus(p.provider_reference).catch(() => null)
      if (parsed) {
        // Re-use the standard pipeline via an internal, already-authenticated call.
        await db.rpc('apply_payment_result', { p_payment: p.id, p_status: parsed.status, p_provider_ref: parsed.providerReference, p_reason: parsed.failureReason ?? null })
      }
    }
    if (p.expires_at && new Date(p.expires_at) < new Date()) await db.rpc('apply_payment_result', { p_payment: p.id, p_status: 'expired', p_provider_ref: null, p_reason: 'Payment window elapsed' })
    ;({ data: p } = await db.from('payments').select('*').eq('id', p.id).single())
  }
  const { data: b } = await db.from('bookings').select('*').eq('id', found.booking.id).single()
  return { status: p.status, payment: p, booking: publicBooking(b) }
})
