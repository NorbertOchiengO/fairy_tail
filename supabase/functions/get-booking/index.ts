import { adminClient } from '../_shared/clients.ts'
import { loadAuthorisedBooking, publicBooking, refundFor } from '../_shared/bookingAccess.ts'
import { HttpError, readJson, serve, str } from '../_shared/http.ts'

// POST { reference, accessToken? } → { detail: BookingDetail | null }
serve(async (req) => {
  const body = await readJson(req)
  const reference = str(body.reference, 20)
  if (!reference) throw new HttpError('validation', 'Booking reference required.')
  const db = adminClient()
  const found = await loadAuthorisedBooking(db, req, reference, str(body.accessToken, 200) || null)
  if (!found) return { detail: null }
  const b = found.booking
  const [items, guests, payments, refunds, history] = await Promise.all([
    db.from('booking_items').select('*').eq('booking_id', b.id), db.from('booking_guests').select('*').eq('booking_id', b.id),
    db.from('payments').select('*').eq('booking_id', b.id).order('created_at', { ascending: false }), db.from('refunds').select('*').eq('booking_id', b.id),
    db.from('booking_status_history').select('*').eq('booking_id', b.id).order('created_at', { ascending: true }),
  ])
  const { policy, refundMinor } = await refundFor(db, b as never, items.data ?? [])
  return {
    detail: {
      booking: publicBooking(b), items: items.data ?? [], guests: guests.data ?? [], payments: payments.data ?? [], refunds: refunds.data ?? [], history: history.data ?? [],
      policy, refundEstimateMinor: ['confirmed', 'partially_paid'].includes(b.status) ? refundMinor : 0,
    },
  }
})
