import { adminClient } from '../_shared/clients.ts'
import { json, serve } from '../_shared/http.ts'
import { processWebhook } from '../_shared/webhooks.ts'

// POST /payment-webhook?provider=<id>   — deployed with verify_jwt=false; authenticity is checked per provider
// (HMAC signature for sandbox, secret callback token + optional IP allow-list for M-Pesa). Never trusts body amounts.
serve(async (req) => {
  const url = new URL(req.url)
  const provider = url.searchParams.get('provider') ?? ''
  const raw = await req.text()
  if (raw.length > 100_000) return json({ error: 'too large' }, req, 413)
  const out = await processWebhook(adminClient(), provider, raw, { headers: req.headers, url })
  // Daraja expects {ResultCode:0}; other providers just need a 2xx.
  return json(out.status === 200 && provider === 'mpesa' ? { ResultCode: 0, ResultDesc: 'Accepted' } : out.body, req, out.status)
})
