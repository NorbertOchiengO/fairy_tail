import { describe, it, expect } from 'vitest'
import { computeQuote, nightlyRate } from '@shared/pricing.ts'
import { DEFAULT_PRICING_SETTINGS, type AccommodationQuoteSource, type PromotionInput } from '@shared/types.ts'
import { evaluateCancellation } from '@shared/cancellation.ts'
import { canTransition } from '@shared/status.ts'

const plan = { id: 'p', accommodation_id: 'a', name: 'Std', base_rate_minor: 1_000_00, weekend_rate_minor: 1_200_00, extra_adult_minor: 300_00, extra_child_minor: 150_00, included_guests: 2, active: true }
const acc: AccommodationQuoteSource = { id: 'a', name: 'Lodge', max_guests: 4, min_nights: 1, max_nights: 14, ratePlan: plan, seasonalRates: [] }
const NOW = new Date('2030-01-01T10:00:00Z')
const settings = { ...DEFAULT_PRICING_SETTINGS, taxRatePercent: 16, depositPercent: 30, balanceDueDaysBeforeStart: 14 }
const base = { category: 'accommodation' as const, accommodationId: 'a', adults: 2, children: 0, rooms: 1 }
// 2030-02-04 is a Monday
describe('pricing engine', () => {
  it('prices weekday nights at the base rate plus tax', () => {
    const r = computeQuote({ ...base, checkIn: '2030-02-04', checkOut: '2030-02-06' }, { settings, now: NOW, accommodation: acc })
    expect(r.ok && r.quote.subtotal_minor).toBe(2_000_00)
    expect(r.ok && r.quote.tax_minor).toBe(320_00)
    expect(r.ok && r.quote.total_minor).toBe(2_320_00)
  })
  it('uses weekend rates for Fri/Sat nights', () => {
    const r = computeQuote({ ...base, checkIn: '2030-02-08', checkOut: '2030-02-10' }, { settings, now: NOW, accommodation: acc })
    expect(r.ok && r.quote.subtotal_minor).toBe(2_400_00)
  })
  it('applies highest-priority seasonal rate and min stay', () => {
    const seasonal = [
      { id: 's1', rate_plan_id: 'p', name: 'Festive', start_date: '2030-02-01', end_date: '2030-02-28', rate_minor: 2_000_00, weekend_rate_minor: null, min_stay: 3, priority: 10 },
      { id: 's2', rate_plan_id: 'p', name: 'Low', start_date: '2030-02-01', end_date: '2030-02-28', rate_minor: 500_00, weekend_rate_minor: null, min_stay: null, priority: 1 },
    ]
    expect(nightlyRate('2030-02-05', plan, seasonal, [5, 6]).rate).toBe(2_000_00)
    const short = computeQuote({ ...base, checkIn: '2030-02-04', checkOut: '2030-02-06' }, { settings, now: NOW, accommodation: { ...acc, seasonalRates: seasonal } })
    expect(!short.ok && short.errors[0].code).toBe('min_stay')
  })
  it('charges extra guests beyond included allowance', () => {
    const r = computeQuote({ ...base, adults: 2, children: 2, checkIn: '2030-02-04', checkOut: '2030-02-05' }, { settings, now: NOW, accommodation: acc })
    expect(r.ok && r.quote.lines.find((l) => l.kind === 'extra_child')?.total_minor).toBe(300_00)
  })
  it('rejects past dates, bad ranges and over-capacity', () => {
    expect(computeQuote({ ...base, checkIn: '2029-12-01', checkOut: '2029-12-03' }, { settings, now: NOW, accommodation: acc }).ok).toBe(false)
    expect(computeQuote({ ...base, checkIn: '2030-02-05', checkOut: '2030-02-05' }, { settings, now: NOW, accommodation: acc }).ok).toBe(false)
    const cap = computeQuote({ ...base, adults: 6, checkIn: '2030-02-04', checkOut: '2030-02-05' }, { settings, now: NOW, accommodation: acc })
    expect(!cap.ok && cap.errors[0].code).toBe('capacity')
  })
  it('offers a deposit only when far enough ahead', () => {
    const far = computeQuote({ ...base, checkIn: '2030-03-04', checkOut: '2030-03-06' }, { settings, now: NOW, accommodation: acc })
    expect(far.ok && far.quote.deposit_applied).toBe(true)
    expect(far.ok && far.quote.deposit_minor + far.quote.balance_minor).toBe(far.ok ? far.quote.total_minor : 0)
    const near = computeQuote({ ...base, checkIn: '2030-01-05', checkOut: '2030-01-06' }, { settings, now: NOW, accommodation: acc })
    expect(near.ok && near.quote.deposit_applied).toBe(false)
  })
  const promo: PromotionInput = { id: 'x', code: 'TEN', discount_type: 'percent', discount_value: 10, min_spend_minor: 1000_00, applies_to: ['accommodation'], valid_from: null, valid_to: '2031-01-01', max_redemptions: 5, redemption_count: 0, per_user_limit: 1, active: true }
  it('validates and applies promotions', () => {
    const req = { ...base, checkIn: '2030-02-04', checkOut: '2030-02-06', promoCode: 'ten' }
    const ok = computeQuote(req, { settings, now: NOW, accommodation: acc, promotion: promo })
    expect(ok.ok && ok.quote.discount_minor).toBe(200_00)
    for (const bad of [{ ...promo, active: false }, { ...promo, valid_to: '2029-01-01' }, { ...promo, redemption_count: 5 }, { ...promo, applies_to: ['package' as const] }, { ...promo, min_spend_minor: 9_999_00 }, null]) {
      const r = computeQuote(req, { settings, now: NOW, accommodation: acc, promotion: bad })
      expect(!r.ok && r.errors[0].code).toBe('invalid_promo')
    }
    const used = computeQuote(req, { settings, now: NOW, accommodation: acc, promotion: promo, userRedemptions: 1 })
    expect(used.ok).toBe(false)
  })
  it('fixed discounts never exceed the subtotal', () => {
    const r = computeQuote({ ...base, checkIn: '2030-02-04', checkOut: '2030-02-05', promoCode: 'BIG' }, { settings, now: NOW, accommodation: acc, promotion: { ...promo, code: 'BIG', discount_type: 'fixed', discount_value: 9_999_999, min_spend_minor: 0 } })
    expect(r.ok && r.quote.total_minor).toBe(0)
  })
  it('extracts tax when prices are tax inclusive', () => {
    const r = computeQuote({ ...base, checkIn: '2030-02-04', checkOut: '2030-02-05' }, { settings: { ...settings, taxInclusive: true }, now: NOW, accommodation: acc })
    expect(r.ok && r.quote.total_minor).toBe(1_000_00)
    expect(r.ok && r.quote.tax_minor).toBe(137_93)
  })
})
describe('cancellation & status', () => {
  const rules = [{ hours_before: 168, refund_percent: 100 }, { hours_before: 48, refund_percent: 50 }]
  it('picks the right refund tier', () => {
    const now = new Date('2030-01-01T00:00:00Z')
    expect(evaluateCancellation(rules, '2030-01-20T14:00:00Z', 1000, now).refundMinor).toBe(1000)
    expect(evaluateCancellation(rules, '2030-01-05T14:00:00Z', 1000, now).refundMinor).toBe(500)
    expect(evaluateCancellation(rules, '2030-01-02T00:00:00Z', 1000, now).refundMinor).toBe(0)
  })
  it('guards status transitions', () => {
    expect(canTransition('expired', 'confirmed')).toBe(false)
    expect(canTransition('awaiting_payment', 'confirmed')).toBe(true)
    expect(canTransition('refunded', 'cancelled')).toBe(false)
  })
})
