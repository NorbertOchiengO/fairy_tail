import { adminClient } from '../_shared/clients.ts'
import { loadAuthorisedBooking } from '../_shared/bookingAccess.ts'
import { fromDbError, readJson, serve, str } from '../_shared/http.ts'

// POST { reference, accessToken? } — abandon an unpaid booking, releasing its inventory.
serve(async (req) => {
  const body = await readJson(req)
  const db = adminClient()
  const found = await loadAuthorisedBooking(db, req, str(body.reference, 20), str(body.accessToken, 200) || null)
  if (!found || found.booking.status !== 'awaiting_payment') return { ok: true }
  const { error } = await db.rpc('cancel_booking', { p_booking: found.booking.id, p_reason: 'Abandoned before payment', p_actor: found.caller?.id ?? null, p_refund_minor: 0 })
  if (error) throw fromDbError(error)
  return { ok: true }
})
