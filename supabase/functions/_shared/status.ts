import type { BookingStatus, PaymentStatus } from './types.ts'

/** Allowed booking status transitions. Enforced in the DB (trigger) and in the demo backend. */
export const BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending: ['awaiting_payment', 'confirmed', 'cancelled', 'expired'],
  awaiting_payment: ['confirmed', 'partially_paid', 'cancelled', 'expired'],
  partially_paid: ['confirmed', 'completed', 'cancelled'],
  confirmed: ['completed', 'cancelled', 'refund_pending'],
  completed: ['refund_pending'],
  cancelled: ['refund_pending', 'refunded'],
  refund_pending: ['refunded', 'cancelled'],
  refunded: [],
  expired: [],
}

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return BOOKING_TRANSITIONS[from]?.includes(to) ?? false
}

/** Statuses that hold inventory. */
export const INVENTORY_HOLDING_STATUSES: BookingStatus[] = [
  'pending',
  'awaiting_payment',
  'confirmed',
  'partially_paid',
  'completed',
]

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  pending: 'Pending',
  awaiting_payment: 'Awaiting payment',
  confirmed: 'Confirmed',
  partially_paid: 'Partially paid',
  completed: 'Completed',
  cancelled: 'Cancelled',
  expired: 'Expired',
  refund_pending: 'Refund pending',
  refunded: 'Refunded',
}

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  unpaid: 'Unpaid',
  pending: 'Payment pending',
  partially_paid: 'Partially paid',
  paid: 'Paid',
  failed: 'Failed',
  refund_pending: 'Refund pending',
  partially_refunded: 'Partially refunded',
  refunded: 'Refunded',
}

/**
 * Derive the payment status from what has been paid / refunded.
 * Payment status is managed separately from booking status.
 */
export function derivePaymentStatus(args: {
  totalMinor: number
  paidMinor: number
  refundedMinor: number
  hasPendingPayment: boolean
  hasPendingRefund: boolean
  lastAttemptFailed?: boolean
}): PaymentStatus {
  const { totalMinor, paidMinor, refundedMinor, hasPendingPayment, hasPendingRefund, lastAttemptFailed } = args
  if (refundedMinor > 0 && refundedMinor >= paidMinor && paidMinor > 0) return 'refunded'
  if (hasPendingRefund) return 'refund_pending'
  if (refundedMinor > 0) return 'partially_refunded'
  if (paidMinor >= totalMinor && totalMinor > 0) return 'paid'
  if (paidMinor > 0) return 'partially_paid'
  if (hasPendingPayment) return 'pending'
  if (lastAttemptFailed) return 'failed'
  return 'unpaid'
}
