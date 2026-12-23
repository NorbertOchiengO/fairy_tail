// Card gateway SLOT. Implement initiate/verify/parse/refund for your gateway (Stripe, Flutterwave, Paystack, DPO …)
// and set CARD_PROVIDER. Until then every call fails cleanly with "not configured" — it never pretends to charge a card.
import type { InitiateInput, InitiateResult, ParsedWebhook, PaymentProvider, RefundInput, RefundResult } from './types.ts'

export const cardConfigured = () => Boolean(Deno.env.get('CARD_PROVIDER') && Deno.env.get('CARD_SECRET_KEY'))
const notConfigured = 'Card payments are not configured for this site.'

export const cardProvider: PaymentProvider = {
  id: 'card',
  displayName: 'Card',
  methods: ['card'],
  isSandbox: false,
  async initiate(_i: InitiateInput): Promise<InitiateResult> {
    return { status: 'failed', providerReference: null, redirectUrl: null, customerInstruction: null, error: notConfigured }
  },
  async verifyWebhook() { return false },
  parseWebhook(): ParsedWebhook | null { return null },
  async refund(_i: RefundInput): Promise<RefundResult> { return { status: 'failed', providerReference: null, error: notConfigured } },
}
