// SANDBOX adapter — never moves real money. Webhooks are signed with HMAC-SHA256 (x-sandbox-signature) so the real
// verification/idempotency path is exercised end to end. Disabled unless PAYMENT_SANDBOX_ENABLED=true.
import { hmacSha256Hex, randomToken, timingSafeEqual } from '../crypto.ts'
import type { InitiateInput, InitiateResult, ParsedWebhook, PaymentProvider, RefundInput, RefundResult } from './types.ts'

export const sandboxEnabled = () => Deno.env.get('PAYMENT_SANDBOX_ENABLED') === 'true'
const secret = () => Deno.env.get('PAYMENT_SANDBOX_WEBHOOK_SECRET') ?? ''

export async function signSandboxBody(rawBody: string): Promise<string> {
  return hmacSha256Hex(secret(), rawBody)
}

export const sandboxProvider: PaymentProvider = {
  id: 'sandbox',
  displayName: 'Sandbox (no real money)',
  methods: ['sandbox', 'mpesa', 'card'],
  isSandbox: true,
  async initiate(input: InitiateInput): Promise<InitiateResult> {
    if (!sandboxEnabled()) return { status: 'failed', providerReference: null, redirectUrl: null, customerInstruction: null, error: 'Sandbox payments are disabled.' }
    return {
      status: 'pending',
      providerReference: `SBX-${randomToken(5).toUpperCase()}`,
      redirectUrl: null,
      customerInstruction: input.method === 'mpesa'
        ? 'SANDBOX: no real STK push is sent. Use the buttons to simulate the customer approving or declining.'
        : 'SANDBOX: no card is charged. Use the buttons to simulate the outcome.',
    }
  },
  async verifyWebhook({ headers, rawBody }) {
    if (!sandboxEnabled() || !secret()) return false
    const sig = headers.get('x-sandbox-signature') ?? ''
    return sig.length > 0 && timingSafeEqual(sig, await hmacSha256Hex(secret(), rawBody))
  },
  parseWebhook(rawBody): ParsedWebhook | null {
    try {
      const j = JSON.parse(rawBody)
      if (!j.eventId || !j.paymentId || !['succeeded', 'failed', 'expired', 'cancelled'].includes(j.status)) return null
      return { eventId: String(j.eventId), paymentId: String(j.paymentId), providerReference: null, status: j.status, amountMinor: typeof j.amountMinor === 'number' ? j.amountMinor : null, currency: j.currency ?? null, failureReason: j.reason ?? null, raw: j }
    } catch { return null }
  },
  async refund(input: RefundInput): Promise<RefundResult> {
    if (!sandboxEnabled()) return { status: 'failed', providerReference: null, error: 'Sandbox payments are disabled.' }
    return { status: 'completed', providerReference: `SBXR-${randomToken(4).toUpperCase()}` }
  },
}
