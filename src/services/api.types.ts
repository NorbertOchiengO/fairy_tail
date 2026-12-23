// ─────────────────────────────────────────────────────────────────────────────
// API CONTRACT for every operation that must NOT be a plain table write (pricing, inventory, payments,
// cancellations, refunds, admin actions). Two implementations satisfy it:
//   • api.demo.ts      — in-browser, uses the shared pricing/availability modules (demo mode only)
//   • api.supabase.ts  — calls Supabase Edge Functions / RPCs (server-side validation, service role)
// UI code imports only `api` from '@/services/api'.
// ─────────────────────────────────────────────────────────────────────────────
import type { PaymentMethod } from '@shared/payments/types.ts'
import type { Quote, QuoteError, QuoteRequest, QuoteResult, TransactionStatus } from '@shared/types.ts'
import type { Booking, BookingGuest, BookingItem, BookingStatusHistory, CancellationPolicy, Payment, Refund } from '@/types/db'

export type ApiErrorCode = 'validation' | 'unavailable' | 'not_found' | 'forbidden' | 'unauthenticated' | 'conflict' | 'payment' | 'unknown'

export class ApiError extends Error {
  code: ApiErrorCode
  details?: QuoteError[]
  constructor(code: ApiErrorCode, message: string, details?: QuoteError[]) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.details = details
  }
}

export interface GuestDetails { name: string; email: string; phone: string | null }
export interface AdditionalGuest { fullName: string; ageGroup: 'adult' | 'child' | 'infant' }

export interface CreateBookingInput {
  request: QuoteRequest
  guest: GuestDetails
  additionalGuests?: AdditionalGuest[]
  specialRequests?: string | null
  /** 'deposit' is honoured only when the server quote has deposit_applied=true; otherwise treated as 'full'. */
  payOption: 'deposit' | 'full'
}
export interface CreateBookingResult {
  booking: Booking
  /** The authoritative, server-computed quote the booking was created from. */
  quote: Quote
  /** Guest-checkout secret (shown once; keep in sessionStorage). Null for signed-in customers. */
  accessToken: string | null
  holdExpiresAt: string
}

export interface BookingAuth { accessToken?: string | null }
export interface BookingDetail {
  booking: Booking
  items: BookingItem[]
  guests: BookingGuest[]
  payments: Payment[]
  refunds: Refund[]
  history: BookingStatusHistory[]
  policy: CancellationPolicy | null
  /** Money that would be refunded if the guest cancelled right now (per policy). */
  refundEstimateMinor: number
}

export interface InitiatePaymentInput {
  reference: string
  accessToken?: string | null
  kind: 'deposit' | 'balance' | 'full'
  method: PaymentMethod
  /** MSISDN for M-Pesa STK push, e.g. 2547XXXXXXXX */
  phone?: string | null
}
export interface InitiatePaymentResult {
  payment: Payment
  redirectUrl: string | null
  customerInstruction: string | null
  isSandbox: boolean
}
export interface PaymentStatusResult { status: TransactionStatus; payment: Payment; booking: Booking }

export interface CancellationResult { booking: Booking; refundEstimateMinor: number; autoCancelled: boolean }

export interface AvailabilityCheck { available: boolean; reason?: string; remaining?: number }

export interface RecordPaymentInput { amountMinor: number; method: 'cash' | 'bank' | 'mpesa' | 'card'; reference?: string | null; note?: string | null }
export interface CancelBookingInput { reason: string; refund: 'policy' | 'full' | 'none' }
export interface ModifyBookingInput { guest_name?: string; guest_email?: string; guest_phone?: string | null; special_requests?: string | null }

export interface AdminApi {
  confirmBooking(bookingId: string, note?: string): Promise<Booking>
  completeBooking(bookingId: string): Promise<Booking>
  cancelBooking(bookingId: string, input: CancelBookingInput): Promise<Booking>
  modifyBooking(bookingId: string, input: ModifyBookingInput): Promise<Booking>
  recordManualPayment(bookingId: string, input: RecordPaymentInput): Promise<Payment>
  requestRefund(input: { paymentId: string; amountMinor: number; reason: string }): Promise<Refund>
  reviewRefund(refundId: string, input: { approve: boolean; note?: string }): Promise<Refund>
  /** Executes an approved refund through the payment provider. Completion is only recorded on provider confirmation. */
  processRefund(refundId: string): Promise<Refund>
  /** Staff-visible reconciliation: compares local payment state with the provider and returns mismatches. */
  reconcilePayments(): Promise<{ checked: number; mismatches: { paymentId: string; local: string; provider: string }[] }>
  publishContent(key: string): Promise<void>
  discardDraftContent(key: string): Promise<void>
  /** Super-admin only. Roles are written server-side with an audit log entry. */
  setStaffRoles(userId: string, roles: import('@shared/types.ts').AppRole[]): Promise<void>
  /** Creates (invites) a staff account by email with roles. */
  inviteStaff(input: { email: string; fullName: string; roles: import('@shared/types.ts').AppRole[] }): Promise<void>
}

export interface Api {
  /** Authoritative price quote (server-side in Supabase mode). */
  quote(req: QuoteRequest): Promise<QuoteResult>
  /** Free units per night for an accommodation: { 'YYYY-MM-DD': freeUnitCount } over [from, to). */
  accommodationCalendar(input: { accommodationId: string; from: string; to: string }): Promise<Record<string, number>>
  checkAvailability(req: QuoteRequest): Promise<AvailabilityCheck>
  /** Atomically validates, prices and holds inventory. Throws ApiError('unavailable'|'validation'|…). */
  createBooking(input: CreateBookingInput): Promise<CreateBookingResult>
  getBooking(reference: string, auth?: BookingAuth): Promise<BookingDetail | null>
  /** Abandon an unpaid booking early, releasing its hold. */
  releaseHold(reference: string, auth?: BookingAuth): Promise<void>
  initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentResult>
  getPaymentStatus(input: { paymentId: string; reference: string; accessToken?: string | null }): Promise<PaymentStatusResult>
  /** Sandbox adapter only: resolves a pending sandbox payment (acts like a signed provider webhook). */
  sandboxResolve(input: { paymentId: string; outcome: 'succeeded' | 'failed' }): Promise<{ duplicate: boolean }>
  requestCancellation(input: { reference: string; accessToken?: string | null; reason: string }): Promise<CancellationResult>
  admin: AdminApi
}
