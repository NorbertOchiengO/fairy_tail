// Provider-independent payment contract. Booking logic only ever talks to this interface, so a new
// gateway = one new adapter file + registration, no changes to the booking engine.
import type { TransactionStatus } from '../types.ts'

export type PaymentMethod = 'mpesa' | 'card' | 'bank' | 'cash' | 'sandbox'

export interface InitiateInput {
  paymentId: string // our payments.id (also used as provider-side merchant reference)
  bookingReference: string
  amountMinor: number
  currency: string
  idempotencyKey: string
  customer: { name: string; email: string; phone?: string | null }
  method: PaymentMethod
  returnUrl: string
  callbackUrl: string // Edge Function webhook URL for this provider
  description: string
}

export interface InitiateResult {
  /** 'pending' when the provider will confirm asynchronously (always true outside sandbox auto-success). */
  status: Extract<TransactionStatus, 'pending' | 'failed'>
  providerReference: string | null
  /** Where to send the customer (hosted card page). Null for push prompts such as M-Pesa STK. */
  redirectUrl: string | null
  /** Human-readable instruction, e.g. "Check your phone and enter your M-Pesa PIN". */
  customerInstruction: string | null
  raw?: unknown
  error?: string
}

export interface ParsedWebhook {
  /** Provider-unique event id used for de-duplication (payment_webhook_events unique(provider,event_id)). */
  eventId: string
  paymentId: string | null // our payments.id if the provider echoes it
  providerReference: string | null
  status: Extract<TransactionStatus, 'succeeded' | 'failed' | 'expired' | 'cancelled'>
  amountMinor: number | null
  currency: string | null
  failureReason?: string | null
  raw: unknown
}

export interface RefundInput {
  paymentId: string
  providerReference: string | null
  amountMinor: number
  currency: string
  reason: string
  idempotencyKey: string
}

export interface RefundResult {
  status: 'processing' | 'completed' | 'failed'
  providerReference: string | null
  error?: string
  raw?: unknown
}

export interface PaymentProvider {
  /** Stable id stored in payments.provider */
  readonly id: string
  readonly displayName: string
  readonly methods: PaymentMethod[]
  /** True when this adapter never moves real money (sandbox/demo). Surfaced in the UI. */
  readonly isSandbox: boolean
  initiate(input: InitiateInput): Promise<InitiateResult>
  /**
   * Verify authenticity of a webhook request (signature / secret / IP allow-list) WITHOUT trusting
   * any body field. Must be constant-time where secrets are compared.
   */
  verifyWebhook(req: { headers: Headers; rawBody: string; url: URL }): Promise<boolean>
  parseWebhook(rawBody: string): ParsedWebhook | null
  refund(input: RefundInput): Promise<RefundResult>
  /** Query provider for the real status (used by reconciliation + delayed confirmations). */
  queryStatus?(providerReference: string): Promise<ParsedWebhook | null>
}
