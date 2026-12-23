// Provider-independent webhook pipeline: verify → record (dedupe) → cross-check → apply (idempotent RPC).
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { notify } from './notifications.ts'
import { getProvider } from './payments/registry.ts'

export async function processWebhook(db: SupabaseClient, providerId: string, rawBody: string, req: { headers: Headers; url: URL }): Promise<{ status: number; body: Record<string, unknown> }> {
  const provider = getProvider(providerId)
  const valid = await provider.verifyWebhook({ headers: req.headers, rawBody, url: req.url })
  if (!valid) {
    await db.from('payment_webhook_events').insert({ provider: providerId, event_id: `invalid:${crypto.randomUUID()}`, signature_valid: false, payload: { note: 'rejected before parsing', length: rawBody.length }, processed: false, processing_error: 'invalid signature' })
    return { status: 401, body: { error: 'invalid signature' } }
  }
  const evt = provider.parseWebhook(rawBody)
  if (!evt) return { status: 400, body: { error: 'unrecognised payload' } }

  // De-duplicate: unique(provider, event_id). A replay of an already-processed event is a no-op 200.
  const ins = await db.from('payment_webhook_events').insert({ provider: providerId, event_id: evt.eventId, signature_valid: true, payload: evt.raw, processed: false })
  let eventRowId: string | null = null
  if (ins.error) {
    if (ins.error.code !== '23505') return { status: 500, body: { error: 'could not record event' } }
    const { data: prev } = await db.from('payment_webhook_events').select('id, processed').eq('provider', providerId).eq('event_id', evt.eventId).maybeSingle()
    if (prev?.processed) return { status: 200, body: { duplicate: true } }
    eventRowId = prev?.id ?? null
  } else {
    const { data: row } = await db.from('payment_webhook_events').select('id').eq('provider', providerId).eq('event_id', evt.eventId).maybeSingle()
    eventRowId = row?.id ?? null
  }
  const finish = async (processed: boolean, error: string | null) => { if (eventRowId) await db.from('payment_webhook_events').update({ processed, processing_error: error }).eq('id', eventRowId) }

  // Locate OUR payment row. Never trust amounts or ids in the body beyond locating the row.
  const q = db.from('payments').select('*').eq('provider', providerId)
  const { data: payment } = evt.paymentId ? await q.eq('id', evt.paymentId).maybeSingle() : await q.eq('provider_reference', evt.providerReference ?? '').maybeSingle()
  if (!payment) { await finish(false, 'payment not found'); return { status: 202, body: { accepted: true, matched: false } } }

  if (evt.status === 'succeeded') {
    const amountOk = evt.amountMinor == null || evt.amountMinor === Number(payment.amount_minor)
    const currencyOk = evt.currency == null || evt.currency === payment.currency
    if (!amountOk || !currencyOk) {
      await finish(false, `amount/currency mismatch (expected ${payment.amount_minor} ${payment.currency})`)
      await notify(db, { audience: 'staff', type: 'payment.mismatch', title: 'Payment amount mismatch', body: `Provider reported a different amount for payment ${payment.id}. Review manually.`, data: { paymentId: payment.id } })
      return { status: 200, body: { accepted: true, applied: false } }
    }
  }
  const { data: result, error } = await db.rpc('apply_payment_result', { p_payment: payment.id, p_status: evt.status, p_provider_ref: evt.providerReference ?? null, p_reason: evt.failureReason ?? null })
  if (error) { await finish(false, error.message); return { status: 500, body: { error: 'apply failed' } } }
  await finish(true, null)
  if (!result?.duplicate && evt.status === 'succeeded') {
    const { data: b } = await db.from('bookings').select('reference, guest_email, user_id').eq('id', payment.booking_id).maybeSingle()
    if (b) await notify(db, { userId: b.user_id, email: b.guest_email, audience: 'user', type: 'payment.succeeded', title: `Payment received — ${b.reference}`, body: `We received your payment for booking ${b.reference}. Thank you.`, data: { reference: b.reference }, channels: ['email'] })
  }
  return { status: 200, body: { accepted: true, duplicate: !!result?.duplicate } }
}
