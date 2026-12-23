// Notification dispatcher. In-app rows are always written. Email/SMS/WhatsApp are sent only when a provider is
// configured; otherwise the row is recorded as 'not_configured'. 'delivered' is NEVER set here — only a provider
// delivery receipt (webhook) may do that; a successful provider API call is recorded as 'sent'.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'

export interface NotifyInput {
  userId?: string | null
  email?: string | null
  audience: 'user' | 'staff'
  type: string
  title: string
  body: string
  data?: Record<string, unknown>
  channels?: ('in_app' | 'email' | 'sms' | 'whatsapp')[]
  phone?: string | null
}

async function sendEmail(to: string, subject: string, text: string): Promise<{ ok: boolean; id?: string; configured: boolean; error?: string }> {
  const provider = Deno.env.get('EMAIL_PROVIDER')
  const key = Deno.env.get('EMAIL_API_KEY')
  if (provider !== 'resend' || !key) return { ok: false, configured: false }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: Deno.env.get('EMAIL_FROM') ?? 'Fairy Tail <onboarding@resend.dev>', to: [to], subject, text }),
    })
    const j = await res.json().catch(() => ({}))
    return res.ok ? { ok: true, id: j.id, configured: true } : { ok: false, configured: true, error: j.message ?? `HTTP ${res.status}` }
  } catch (e) { return { ok: false, configured: true, error: e instanceof Error ? e.message : 'send failed' } }
}
async function sendSms(to: string, text: string): Promise<{ ok: boolean; id?: string; configured: boolean; error?: string }> {
  const provider = Deno.env.get('SMS_PROVIDER')
  const key = Deno.env.get('SMS_API_KEY')
  const username = Deno.env.get('SMS_USERNAME')
  if (provider !== 'africastalking' || !key || !username) return { ok: false, configured: false }
  try {
    const res = await fetch('https://api.africastalking.com/version1/messaging', {
      method: 'POST', headers: { apiKey: key, Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ username, to, message: text }),
    })
    const j = await res.json().catch(() => ({}))
    const r = j?.SMSMessageData?.Recipients?.[0]
    return res.ok && r?.status === 'Success' ? { ok: true, id: r.messageId, configured: true } : { ok: false, configured: true, error: r?.status ?? `HTTP ${res.status}` }
  } catch (e) { return { ok: false, configured: true, error: e instanceof Error ? e.message : 'send failed' } }
}

/** Writes the notification rows and attempts external delivery. Never throws (notifications must not break bookings). */
export async function notify(db: SupabaseClient, n: NotifyInput): Promise<void> {
  try {
    const channels = n.channels ?? ['in_app']
    for (const channel of channels) {
      const base = { user_id: n.userId ?? null, audience: n.audience, type: n.type, title: n.title, body: n.body, data: { ...(n.data ?? {}), ...(n.email ? { email: n.email } : {}) }, channel }
      if (channel === 'in_app') { await db.from('notifications').insert({ ...base, delivery_status: 'sent' }); continue }
      let r: { ok: boolean; id?: string; configured: boolean; error?: string }
      if (channel === 'email' && n.email) r = await sendEmail(n.email, n.title, n.body)
      else if (channel === 'sms' && n.phone) r = await sendSms(n.phone, `${n.title}: ${n.body}`)
      else r = { ok: false, configured: false } // whatsapp / missing recipient
      await db.from('notifications').insert({ ...base, delivery_status: r.ok ? 'sent' : r.configured ? 'failed' : 'not_configured', provider_message_id: r.id ?? null })
    }
  } catch (e) { console.error('notify failed', e) }
}
