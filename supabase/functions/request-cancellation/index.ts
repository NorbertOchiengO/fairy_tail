import { adminClient } from '../_shared/clients.ts'
import { loadAuthorisedBooking, publicBooking, refundFor } from '../_shared/bookingAccess.ts'
import { HttpError, fromDbError, readJson, serve, str } from '../_shared/http.ts'
import { notify } from '../_shared/notifications.ts'

// POST { reference, accessToken?, reason } — unpaid bookings cancel immediately; paid ones create a staff-reviewed request.
serve(async (req) => {
  const body = await readJson(req)
  const reason = str(body.reason, 1000) || 'Cancelled by guest'
  const db = adminClient()
  const found = await loadAuthorisedBooking(db, req, str(body.reference, 20), str(body.accessToken, 200) || null)
  if (!found) throw new HttpError('not_found', 'Booking not found.')
  const b = found.booking
  if (!['awaiting_payment', 'pending', 'confirmed', 'partially_paid'].includes(b.status)) throw new HttpError('conflict', 'This booking can no longer be cancelled online.')
  const { data: items } = await db.from('booking_items').select('accommodation_id, experience_id, package_id').eq('booking_id', b.id)
  const { refundMinor } = await refundFor(db, b as never, items ?? [])
  if (Number(b.amount_paid_minor) === 0) {
    const { data, error } = await db.rpc('cancel_booking', { p_booking: b.id, p_reason: reason, p_actor: found.caller?.id ?? null, p_refund_minor: 0 })
    if (error) throw fromDbError(error)
    return { booking: publicBooking(data), refundEstimateMinor: 0, autoCancelled: true }
  }
  const { data, error } = await db.from('bookings').update({ cancellation_requested_at: new Date().toISOString(), cancellation_reason: reason }).eq('id', b.id).select().single()
  if (error) throw fromDbError(error)
  await notify(db, { audience: 'staff', type: 'booking.cancellation_requested', title: `Cancellation requested: ${b.reference}`, body: reason, data: { reference: b.reference } })
  return { booking: publicBooking(data), refundEstimateMinor: ['confirmed', 'partially_paid'].includes(b.status) ? refundMinor : 0, autoCancelled: false }
})
