import { adminClient } from '../_shared/clients.ts'
import { HttpError, readJson, serve, str } from '../_shared/http.ts'
import { sandboxEnabled, signSandboxBody } from '../_shared/payments/sandbox.ts'
import { processWebhook } from '../_shared/webhooks.ts'

// POST { paymentId, outcome:'succeeded'|'failed' } — SANDBOX ONLY. Signs an event server-side and feeds it through the
// REAL webhook pipeline (signature check, dedupe, amount cross-check, idempotent apply). Refuses when sandbox is disabled.
serve(async (req) => {
  if (!sandboxEnabled()) throw new HttpError('forbidden', 'Sandbox payments are disabled on this deployment.')
  const body = await readJson(req)
  const outcome = str(body.outcome, 12)
  if (!['succeeded', 'failed'].includes(outcome)) throw new HttpError('validation', 'Invalid outcome.')
  const db = adminClient()
  const { data: p } = await db.from('payments').select('*').eq('id', str(body.paymentId, 50)).maybeSingle()
  if (!p || p.provider !== 'sandbox') throw new HttpError('not_found', 'Sandbox payment not found.')
  const raw = JSON.stringify({ eventId: `${p.id}:${outcome}`, paymentId: p.id, status: outcome, amountMinor: Number(p.amount_minor), currency: p.currency })
  const headers = new Headers({ 'x-sandbox-signature': await signSandboxBody(raw) })
  const out = await processWebhook(db, 'sandbox', raw, { headers, url: new URL(req.url) })
  if (out.status >= 400) throw new HttpError('payment', String(out.body.error ?? 'Sandbox webhook rejected.'))
  return { duplicate: out.body.duplicate === true }
})
