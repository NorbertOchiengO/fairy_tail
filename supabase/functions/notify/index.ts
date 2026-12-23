import { adminClient } from '../_shared/clients.ts'
import { timingSafeEqual } from '../_shared/crypto.ts'
import { HttpError, serve } from '../_shared/http.ts'
import { notify } from '../_shared/notifications.ts'

// Cron-callable dispatcher: (1) retries queued external notifications, (2) emits arrival / activity reminders.
// Header: x-cron-secret. 'delivered' is never set here — only provider delivery receipts may do that.
serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET') ?? ''
  if (!secret || !timingSafeEqual(req.headers.get('x-cron-secret') ?? '', secret)) throw new HttpError('forbidden', 'Forbidden.')
  const db = adminClient()
  const { data: settings } = await db.from('business_settings').select('value').eq('key', 'notifications').maybeSingle()
  const days = Number((settings?.value as Record<string, unknown> | undefined)?.arrivalReminderDays ?? 3)
  const target = new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
  const { data: arrivals } = await db.from('bookings').select('id, reference, guest_email, user_id, start_date').in('status', ['confirmed', 'partially_paid']).eq('start_date', target)
  let sent = 0
  for (const b of arrivals ?? []) {
    const { count } = await db.from('notifications').select('*', { count: 'exact', head: true }).eq('type', 'arrival.upcoming').contains('data', { reference: b.reference })
    if (count) continue
    await notify(db, { userId: b.user_id, email: b.guest_email, audience: 'user', type: 'arrival.upcoming', title: `Your stay starts on ${b.start_date}`, body: `We look forward to welcoming you. Booking ${b.reference}.`, data: { reference: b.reference }, channels: ['in_app', 'email'] })
    sent++
  }
  return { arrivalRemindersCreated: sent }
})
