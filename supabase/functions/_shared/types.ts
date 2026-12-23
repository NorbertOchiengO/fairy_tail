// Shared, dependency-free domain types. Imported by the frontend (via "@shared/*"),
// the in-browser demo backend, unit tests AND Supabase Edge Functions (Deno).
// Rules: no imports from outside this folder, always use explicit ".ts" extensions.
//
// MONEY: every amount is an integer in MINOR units (KES cents). 12,500.00 KES => 1250000.
// DATES: plain calendar dates are 'YYYY-MM-DD' strings (property-local). Timestamps are ISO strings.

export type BookingCategory = 'accommodation' | 'experience' | 'package'

export type BookingStatus =
  | 'pending'
  | 'awaiting_payment'
  | 'confirmed'
  | 'partially_paid'
  | 'completed'
  | 'cancelled'
  | 'expired'
  | 'refund_pending'
  | 'refunded'

export type PaymentStatus =
  | 'unpaid'
  | 'pending'
  | 'partially_paid'
  | 'paid'
  | 'failed'
  | 'refund_pending'
  | 'partially_refunded'
  | 'refunded'

export type TransactionStatus = 'pending' | 'succeeded' | 'failed' | 'expired' | 'cancelled'
export type RefundStatus = 'requested' | 'approved' | 'processing' | 'completed' | 'failed' | 'rejected'

export type AppRole =
  | 'super_admin'
  | 'resort_manager'
  | 'reservations_officer'
  | 'finance_officer'
  | 'content_manager'

export type Permission =
  | 'bookings.read'
  | 'bookings.write'
  | 'bookings.cancel'
  | 'payments.read'
  | 'payments.refund'
  | 'catalogue.write'
  | 'content.write'
  | 'customers.read'
  | 'enquiries.manage'
  | 'promotions.manage'
  | 'reports.read'
  | 'staff.manage'
  | 'settings.manage'

export type DiscountType = 'percent' | 'fixed'

// ─── Pricing inputs (subset of DB rows the pricing engine needs) ──────────────
export interface PricingSettings {
  currency: string
  taxRatePercent: number // e.g. 16
  taxInclusive: boolean // true => listed prices already include tax (tax is extracted, not added)
  serviceChargePercent: number // applied to (subtotal - discount)
  depositPercent: number // 0..100; 0 => always full payment
  balanceDueDaysBeforeStart: number // deposit only offered if start is further away than this
  holdMinutes: number // how long unpaid inventory holds last
  weekendNights: number[] // JS getUTCDay() values for "weekend" nights; default [5,6] (Fri, Sat)
}

export const DEFAULT_PRICING_SETTINGS: PricingSettings = {
  currency: 'KES',
  taxRatePercent: 16,
  taxInclusive: false,
  serviceChargePercent: 0,
  depositPercent: 30,
  balanceDueDaysBeforeStart: 14,
  holdMinutes: 30,
  weekendNights: [5, 6],
}

export interface RatePlanInput {
  id: string
  accommodation_id: string
  name: string
  base_rate_minor: number
  weekend_rate_minor: number | null
  extra_adult_minor: number
  extra_child_minor: number
  included_guests: number // per room
  active: boolean
}

export interface SeasonalRateInput {
  id: string
  rate_plan_id: string
  name: string
  start_date: string // inclusive
  end_date: string // inclusive
  rate_minor: number
  weekend_rate_minor: number | null
  min_stay: number | null
  priority: number // higher wins on overlap
}

export interface ExtraInput {
  id: string
  name: string
  price_minor: number
  pricing_mode: 'per_booking' | 'per_person' | 'per_night'
  active: boolean
}

export interface PromotionInput {
  id: string
  code: string
  discount_type: DiscountType
  discount_value: number // percent (0-100) or minor units
  min_spend_minor: number
  applies_to: BookingCategory[] | null // null/empty => all
  valid_from: string | null
  valid_to: string | null
  max_redemptions: number | null
  redemption_count: number
  per_user_limit: number | null
  active: boolean
}

export interface AccommodationQuoteSource {
  id: string
  name: string
  max_guests: number
  min_nights: number
  max_nights: number | null
  ratePlan: RatePlanInput
  seasonalRates: SeasonalRateInput[]
}

export interface ExperienceQuoteSource {
  id: string
  name: string
  price_minor: number
  child_price_minor: number | null
  min_participants: number
  max_participants: number
  min_age: number | null
}

export interface SessionQuoteSource {
  id: string
  experience_id: string
  starts_at: string
  price_override_minor: number | null
  status: 'open' | 'closed' | 'cancelled'
}

export interface PackageQuoteSource {
  id: string
  name: string
  price_per_person_minor: number
  child_price_minor: number | null
  single_supplement_minor: number
  min_travellers: number
  max_travellers: number
}

export interface DepartureQuoteSource {
  id: string
  package_id: string
  departs_on: string
  price_override_minor: number | null
  status: 'open' | 'closed' | 'cancelled'
  booking_closes_on: string | null
}

// ─── Quote request / result ──────────────────────────────────────────────────
export type QuoteRequest =
  | {
      category: 'accommodation'
      accommodationId: string
      checkIn: string
      checkOut: string
      adults: number
      children: number
      rooms: number
      extras?: { extraId: string; quantity: number }[]
      promoCode?: string | null
    }
  | {
      category: 'experience'
      experienceId: string
      sessionId: string
      adults: number
      children: number
      extras?: { extraId: string; quantity: number }[]
      promoCode?: string | null
    }
  | {
      category: 'package'
      packageId: string
      departureId: string
      adults: number
      children: number
      singleRooms?: number
      extras?: { extraId: string; quantity: number }[]
      promoCode?: string | null
    }

export interface QuoteLine {
  kind: 'room_night' | 'extra_adult' | 'extra_child' | 'participant' | 'traveller' | 'supplement' | 'extra'
  description: string
  quantity: number
  unit_minor: number
  total_minor: number
  date?: string
}

export interface QuoteError {
  code:
    | 'invalid_dates'
    | 'min_stay'
    | 'max_stay'
    | 'capacity'
    | 'min_participants'
    | 'max_participants'
    | 'min_age'
    | 'session_unavailable'
    | 'departure_unavailable'
    | 'booking_closed'
    | 'no_rate'
    | 'invalid_promo'
    | 'not_found'
    | 'invalid_quantity'
  message: string
}

export interface Quote {
  currency: string
  lines: QuoteLine[]
  subtotal_minor: number
  discount_minor: number
  promo: { code: string; description: string } | null
  service_charge_minor: number
  tax_minor: number
  tax_inclusive: boolean
  total_minor: number
  deposit_minor: number // amount due now (== total if deposit not offered)
  balance_minor: number // total - deposit
  deposit_applied: boolean
  nights?: number
  startDate: string | null
}

export type QuoteResult = { ok: true; quote: Quote } | { ok: false; errors: QuoteError[] }

// ─── Cancellation policies ───────────────────────────────────────────────────
export interface CancellationRule {
  hours_before: number // rule applies if cancelling at least this many hours before start
  refund_percent: number // 0..100 of amount paid
}
