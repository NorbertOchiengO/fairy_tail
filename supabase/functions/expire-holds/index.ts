import { adminClient } from '../_shared/clients.ts'
import { timingSafeEqual } from '../_shared/crypto.ts'
import { HttpError, fromDbError, serve } from '../_shared/http.ts'

// Cron-callable (every minute): expires unpaid holds and stale pending payments. Header: x-cron-secret.
serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET') ?? ''
  if (!secret || !timingSafeEqual(req.headers.get('x-cron-secret') ?? '', secret)) throw new HttpError('forbidden', 'Forbidden.')
  const db = adminClient()
  const { data, error } = await db.rpc('expire_inventory_holds')
  if (error) throw fromDbError(error)
  const { data: stale } = await db.from('payments').select('id').eq('status', 'pending').lt('expires_at', new Date().toISOString())
  for (const p of stale ?? []) await db.rpc('apply_payment_result', { p_payment: p.id, p_status: 'expired', p_provider_ref: null, p_reason: 'Payment window elapsed' })
  return { expiredBookings: data, expiredPayments: stale?.length ?? 0 }
})
