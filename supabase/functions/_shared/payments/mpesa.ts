// M-Pesa Daraja (Lipa Na M-Pesa Online / STK Push) adapter.
// STATUS: implemented from the public Daraja documentation; NOT yet exercised against live Safaricom credentials.
// Verify in the Daraja sandbox before enabling in production (see docs/PAYMENTS.md).
import { timingSafeEqual } from '../crypto.ts'
import type { InitiateInput, InitiateResult, ParsedWebhook, PaymentProvider, RefundInput, RefundResult } from './types.ts'

const env = (k: string) => Deno.env.get(k) ?? ''
const base = () => (env('MPESA_ENV') === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke')
export const mpesaConfigured = () => Boolean(env('MPESA_CONSUMER_KEY') && env('MPESA_CONSUMER_SECRET') && env('MPESA_SHORTCODE') && env('MPESA_PASSKEY') && env('MPESA_CALLBACK_SECRET'))

/** Normalise Kenyan numbers to 2547XXXXXXXX / 2541XXXXXXXX. */
export function normaliseMsisdn(raw: string): string | null {
  const d = raw.replace(/[^\d]/g, '')
  const m = d.match(/^(?:254|0)?([17]\d{8})$/)
  return m ? `254${m[1]}` : null
}
function timestamp(): string {
  const d = new Date(Date.now() + 3 * 3600_000) // Africa/Nairobi
  return d.toISOString().replace(/[-:T]/g, '').slice(0, 14)
}
async function accessToken(): Promise<string> {
  const res = await fetch(`${base()}/oauth/v1/generate?grant_type=client_credentials`, { headers: { Authorization: `Basic ${btoa(`${env('MPESA_CONSUMER_KEY')}:${env('MPESA_CONSUMER_SECRET')}`)}` } })
  if (!res.ok) throw new Error(`Daraja auth failed (${res.status})`)
  return (await res.json()).access_token as string
}
const password = (ts: string) => btoa(`${env('MPESA_SHORTCODE')}${env('MPESA_PASSKEY')}${ts}`)

export const mpesaProvider: PaymentProvider = {
  id: 'mpesa',
  displayName: 'M-Pesa',
  methods: ['mpesa'],
  isSandbox: false,
  async initiate(input: InitiateInput): Promise<InitiateResult> {
    if (!mpesaConfigured()) return { status: 'failed', providerReference: null, redirectUrl: null, customerInstruction: null, error: 'M-Pesa is not configured.' }
    const msisdn = normaliseMsisdn(input.customer.phone ?? '')
    if (!msisdn) return { status: 'failed', providerReference: null, redirectUrl: null, customerInstruction: null, error: 'Enter a valid Kenyan M-Pesa number.' }
    try {
      const ts = timestamp()
      const cb = new URL(input.callbackUrl)
      cb.searchParams.set('token', env('MPESA_CALLBACK_SECRET'))
      const body = {
        BusinessShortCode: env('MPESA_SHORTCODE'), Password: password(ts), Timestamp: ts, TransactionType: 'CustomerPayBillOnline',
        Amount: Math.ceil(input.amountMinor / 100), PartyA: msisdn, PartyB: env('MPESA_SHORTCODE'), PhoneNumber: msisdn,
        CallBackURL: cb.toString(), AccountReference: input.bookingReference.slice(0, 12), TransactionDesc: input.description.slice(0, 20),
      }
      const res = await fetch(`${base()}/mpesa/stkpush/v1/processrequest`, { method: 'POST', headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const j = await res.json()
      if (!res.ok || String(j.ResponseCode) !== '0') return { status: 'failed', providerReference: null, redirectUrl: null, customerInstruction: null, error: j.errorMessage ?? j.ResponseDescription ?? 'M-Pesa rejected the request.', raw: { ...j } }
      return { status: 'pending', providerReference: j.CheckoutRequestID, redirectUrl: null, customerInstruction: 'Check your phone and enter your M-Pesa PIN to approve the payment.', raw: j }
    } catch (e) {
      return { status: 'failed', providerReference: null, redirectUrl: null, customerInstruction: null, error: e instanceof Error ? e.message : 'M-Pesa request failed.' }
    }
  },
  async verifyWebhook({ url, headers }) {
    // Daraja does not sign callbacks, so authenticity = secret token in the callback URL we registered + optional IP allow-list.
    const secret = env('MPESA_CALLBACK_SECRET')
    if (!secret) return false
    if (!timingSafeEqual(url.searchParams.get('token') ?? '', secret)) return false
    const ips = env('MPESA_CALLBACK_IPS').split(',').map((s) => s.trim()).filter(Boolean)
    if (ips.length) {
      const ip = (headers.get('x-forwarded-for') ?? '').split(',')[0].trim()
      if (!ips.includes(ip)) return false
    }
    return true
  },
  parseWebhook(rawBody): ParsedWebhook | null {
    try {
      const cb = JSON.parse(rawBody)?.Body?.stkCallback
      if (!cb?.CheckoutRequestID) return null
      const items: { Name: string; Value?: unknown }[] = cb.CallbackMetadata?.Item ?? []
      const get = (n: string) => items.find((i) => i.Name === n)?.Value
      const code = Number(cb.ResultCode)
      const amount = get('Amount')
      return {
        eventId: `${cb.CheckoutRequestID}:${code}`, paymentId: null, providerReference: String(cb.CheckoutRequestID),
        status: code === 0 ? 'succeeded' : code === 1032 ? 'cancelled' : code === 1037 ? 'expired' : 'failed',
        amountMinor: typeof amount === 'number' ? Math.round(amount * 100) : null, currency: 'KES', failureReason: code === 0 ? null : String(cb.ResultDesc ?? ''),
        raw: { ...cb, mpesaReceipt: get('MpesaReceiptNumber') },
      }
    } catch { return null }
  },
  async queryStatus(checkoutRequestId): Promise<ParsedWebhook | null> {
    if (!mpesaConfigured()) return null
    const ts = timestamp()
    const res = await fetch(`${base()}/mpesa/stkpushquery/v1/query`, { method: 'POST', headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ BusinessShortCode: env('MPESA_SHORTCODE'), Password: password(ts), Timestamp: ts, CheckoutRequestID: checkoutRequestId }) })
    const j = await res.json()
    if (!res.ok || j.ResultCode === undefined) return null // still processing / unknown: leave pending
    const code = Number(j.ResultCode)
    return { eventId: `${checkoutRequestId}:${code}:query`, paymentId: null, providerReference: checkoutRequestId, status: code === 0 ? 'succeeded' : code === 1032 ? 'cancelled' : code === 1037 ? 'expired' : 'failed', amountMinor: null, currency: 'KES', failureReason: code === 0 ? null : String(j.ResultDesc ?? ''), raw: j }
  },
  async refund(_input: RefundInput): Promise<RefundResult> {
    // Daraja reversals need a separate initiator credential + approval. Until configured, payouts are manual.
    return { status: 'processing', providerReference: null, error: 'Automatic M-Pesa reversal is not enabled. Pay out manually, then confirm the refund in the admin.' }
  },
}
