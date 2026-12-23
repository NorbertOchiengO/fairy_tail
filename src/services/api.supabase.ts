// Supabase implementation of the `Api` contract. Every privileged/pricing/payment operation is an Edge Function call:
// the browser sends intent only (never prices) and the function validates, prices and writes with the service role.
import type { QuoteRequest, QuoteResult } from '@shared/types.ts'
import { requireSupabase } from '@/lib/supabase'
import { ApiError, type Api, type ApiErrorCode, type AvailabilityCheck, type BookingDetail, type CreateBookingResult, type InitiatePaymentResult, type PaymentStatusResult, type CancellationResult } from './api.types'

async function call<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await requireSupabase().functions.invoke(fn, { body })
  if (error) {
    // FunctionsHttpError carries the Response; our functions always reply {error:{code,message,details}}.
    const ctx = (error as { context?: Response }).context
    if (ctx && typeof ctx.json === 'function') {
      try {
        const j = await ctx.clone().json()
        if (j?.error) throw new ApiError((j.error.code as ApiErrorCode) ?? 'unknown', j.error.message ?? 'Request failed.', Array.isArray(j.error.details) ? j.error.details : undefined)
      } catch (e) {
        if (e instanceof ApiError) throw e
      }
    }
    throw new ApiError('unknown', 'We could not reach the booking service. Please try again.')
  }
  return data as T
}
const admin = <T>(action: string, args: Record<string, unknown>) => call<T>('admin-action', { action, ...args })

export const supabaseApi: Api = {
  async quote(req: QuoteRequest): Promise<QuoteResult> {
    return (await call<{ result: QuoteResult }>('quote', { request: req })).result
  },
  async accommodationCalendar({ accommodationId, from, to }) {
    const { data, error } = await requireSupabase().rpc('accommodation_calendar', { p_accommodation: accommodationId, p_from: from, p_to: to })
    if (error) throw new ApiError('unknown', 'Could not load availability.')
    return Object.fromEntries((data as { night: string; free_units: number }[]).map((r) => [r.night, r.free_units]))
  },
  async checkAvailability(req): Promise<AvailabilityCheck> {
    const r = await call<{ result: QuoteResult; availability?: AvailabilityCheck }>('quote', { request: req, checkAvailability: true })
    if (!r.result.ok) return { available: false, reason: r.result.errors[0]?.message }
    return r.availability ?? { available: true }
  },
  createBooking: (input) => call<CreateBookingResult>('create-booking', input as unknown as Record<string, unknown>),
  async getBooking(reference, auth) {
    return (await call<{ detail: BookingDetail | null }>('get-booking', { reference, accessToken: auth?.accessToken ?? null })).detail
  },
  async releaseHold(reference, auth) { await call('release-hold', { reference, accessToken: auth?.accessToken ?? null }) },
  initiatePayment: (input) => call<InitiatePaymentResult>('payment-initiate', { ...input }),
  getPaymentStatus: (input) => call<PaymentStatusResult>('payment-status', { ...input }),
  sandboxResolve: (input) => call<{ duplicate: boolean }>('sandbox-resolve', { ...input }),
  requestCancellation: (input) => call<CancellationResult>('request-cancellation', { ...input }),
  admin: {
    async confirmBooking(bookingId, note) { return (await admin<{ booking: never }>('confirmBooking', { bookingId, note })).booking },
    async completeBooking(bookingId) { return (await admin<{ booking: never }>('completeBooking', { bookingId })).booking },
    async cancelBooking(bookingId, input) { return (await admin<{ booking: never }>('cancelBooking', { bookingId, ...input })).booking },
    async modifyBooking(bookingId, input) { return (await admin<{ booking: never }>('modifyBooking', { bookingId, input })).booking },
    async recordManualPayment(bookingId, input) { return (await admin<{ payment: never }>('recordManualPayment', { bookingId, input })).payment },
    async requestRefund(input) { return (await admin<{ refund: never }>('requestRefund', { ...input })).refund },
    async reviewRefund(refundId, input) { return (await admin<{ refund: never }>('reviewRefund', { refundId, ...input })).refund },
    async processRefund(refundId) { return (await admin<{ refund: never }>('processRefund', { refundId })).refund },
    reconcilePayments: () => admin('reconcilePayments', {}),
    async publishContent(key) { await admin('publishContent', { key }) },
    async discardDraftContent(key) { await admin('discardDraftContent', { key }) },
    async setStaffRoles(userId, roles) { await admin('setStaffRoles', { userId, roles }) },
    async inviteStaff(input) { await admin('inviteStaff', { ...input }) },
  },
}
