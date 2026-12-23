// Central pricing engine. PURE: no I/O. The Edge Function `create-booking` loads the rows
// from Postgres and calls computeQuote(); the browser calls the same function ONLY to show an
// estimate (the server result is always authoritative and is what gets stored/charged).
import { dayOfWeek, eachNight, isISODate, nightsBetween, today } from './dates.ts'
import { percentOf, taxFromInclusive } from './money.ts'
import type {
  AccommodationQuoteSource,
  DepartureQuoteSource,
  ExperienceQuoteSource,
  ExtraInput,
  PackageQuoteSource,
  PricingSettings,
  PromotionInput,
  Quote,
  QuoteError,
  QuoteLine,
  QuoteRequest,
  QuoteResult,
  SeasonalRateInput,
  SessionQuoteSource,
} from './types.ts'

export interface PricingContext {
  settings: PricingSettings
  now?: Date
  accommodation?: AccommodationQuoteSource | null
  experience?: ExperienceQuoteSource | null
  session?: SessionQuoteSource | null
  pkg?: PackageQuoteSource | null
  departure?: DepartureQuoteSource | null
  extras?: ExtraInput[]
  /** Promotion row already looked up by (case-insensitive) code, or null if code unknown. */
  promotion?: PromotionInput | null
  /** How many times THIS customer has already redeemed the promotion. */
  userRedemptions?: number
}

const err = (code: QuoteError['code'], message: string): QuoteError => ({ code, message })

export function isWeekendNight(date: string, weekendNights: number[]): boolean {
  return weekendNights.includes(dayOfWeek(date))
}

/** Pick the rate for a given night: highest-priority seasonal rate, else plan rate. */
export function nightlyRate(
  date: string,
  plan: { base_rate_minor: number; weekend_rate_minor: number | null },
  seasonal: SeasonalRateInput[],
  weekendNights: number[],
): { rate: number; label: string } {
  const weekend = isWeekendNight(date, weekendNights)
  const season = seasonal
    .filter((s) => s.start_date <= date && date <= s.end_date)
    .sort((a, b) => b.priority - a.priority)[0]
  if (season) {
    const rate = weekend && season.weekend_rate_minor != null ? season.weekend_rate_minor : season.rate_minor
    return { rate, label: season.name }
  }
  const rate = weekend && plan.weekend_rate_minor != null ? plan.weekend_rate_minor : plan.base_rate_minor
  return { rate, label: weekend ? 'Weekend rate' : 'Standard rate' }
}

function priceExtras(
  requested: { extraId: string; quantity: number }[] | undefined,
  extras: ExtraInput[] | undefined,
  people: number,
  nights: number,
  errors: QuoteError[],
): QuoteLine[] {
  const lines: QuoteLine[] = []
  for (const r of requested ?? []) {
    if (!Number.isInteger(r.quantity) || r.quantity < 1 || r.quantity > 50) {
      errors.push(err('invalid_quantity', 'Extra quantity is invalid.'))
      continue
    }
    const x = extras?.find((e) => e.id === r.extraId && e.active)
    if (!x) {
      errors.push(err('not_found', 'An additional service is no longer available.'))
      continue
    }
    const mult = x.pricing_mode === 'per_person' ? people : x.pricing_mode === 'per_night' ? Math.max(nights, 1) : 1
    const qty = r.quantity * mult
    lines.push({
      kind: 'extra',
      description: x.name + (x.pricing_mode === 'per_booking' ? '' : x.pricing_mode === 'per_person' ? ' (per person)' : ' (per night)'),
      quantity: qty,
      unit_minor: x.price_minor,
      total_minor: qty * x.price_minor,
    })
  }
  return lines
}

export function validatePromotion(
  promo: PromotionInput | null | undefined,
  category: QuoteRequest['category'],
  subtotalMinor: number,
  userRedemptions: number,
  nowDate: string,
): QuoteError | null {
  if (!promo) return err('invalid_promo', 'That promotional code is not valid.')
  if (!promo.active) return err('invalid_promo', 'That promotional code is no longer active.')
  if (promo.valid_from && nowDate < promo.valid_from) return err('invalid_promo', 'That promotional code is not valid yet.')
  if (promo.valid_to && nowDate > promo.valid_to) return err('invalid_promo', 'That promotional code has expired.')
  if (promo.max_redemptions != null && promo.redemption_count >= promo.max_redemptions)
    return err('invalid_promo', 'That promotional code has been fully redeemed.')
  if (promo.per_user_limit != null && userRedemptions >= promo.per_user_limit)
    return err('invalid_promo', 'You have already used that promotional code.')
  if (promo.applies_to && promo.applies_to.length > 0 && !promo.applies_to.includes(category))
    return err('invalid_promo', 'That promotional code does not apply to this type of booking.')
  if (subtotalMinor < promo.min_spend_minor) return err('invalid_promo', 'Your booking is below the minimum spend for that code.')
  return null
}

export function computeDiscount(promo: PromotionInput, subtotalMinor: number): number {
  const raw = promo.discount_type === 'percent' ? percentOf(subtotalMinor, Math.min(100, promo.discount_value)) : promo.discount_value
  return Math.max(0, Math.min(raw, subtotalMinor))
}

interface Totals {
  subtotal: number
  discount: number
  service: number
  tax: number
  total: number
}

export function computeTotals(subtotal: number, discount: number, s: PricingSettings): Totals {
  const taxable = subtotal - discount
  const service = percentOf(taxable, s.serviceChargePercent)
  const base = taxable + service
  if (s.taxInclusive) {
    // listed prices already include tax: total is unchanged; tax is reported for display.
    return { subtotal, discount, service, tax: taxFromInclusive(base, s.taxRatePercent), total: base }
  }
  const tax = percentOf(base, s.taxRatePercent)
  return { subtotal, discount, service, tax, total: base + tax }
}

export function computeDeposit(
  total: number,
  startDate: string | null,
  s: PricingSettings,
  nowDate: string,
): { deposit: number; applied: boolean } {
  if (s.depositPercent <= 0 || s.depositPercent >= 100 || !startDate) return { deposit: total, applied: false }
  const daysAway = nightsBetween(nowDate, startDate)
  if (daysAway <= s.balanceDueDaysBeforeStart) return { deposit: total, applied: false }
  const deposit = Math.min(total, percentOf(total, s.depositPercent))
  return { deposit, applied: deposit < total }
}

export function computeQuote(req: QuoteRequest, ctx: PricingContext): QuoteResult {
  const errors: QuoteError[] = []
  const lines: QuoteLine[] = []
  const settings = ctx.settings
  const nowDate = today(ctx.now ?? new Date())
  let startDate: string | null = null
  let nights: number | undefined
  let people = 0

  if (!Number.isInteger(req.adults) || req.adults < 1 || !Number.isInteger(req.children) || req.children < 0) {
    return { ok: false, errors: [err('invalid_quantity', 'At least one adult is required.')] }
  }
  people = req.adults + req.children

  if (req.category === 'accommodation') {
    const a = ctx.accommodation
    if (!a) return { ok: false, errors: [err('not_found', 'Accommodation not found.')] }
    if (!isISODate(req.checkIn) || !isISODate(req.checkOut) || req.checkOut <= req.checkIn)
      return { ok: false, errors: [err('invalid_dates', 'Please choose valid check-in and check-out dates.')] }
    if (req.checkIn < nowDate) return { ok: false, errors: [err('invalid_dates', 'Check-in cannot be in the past.')] }
    if (!Number.isInteger(req.rooms) || req.rooms < 1 || req.rooms > 20)
      return { ok: false, errors: [err('invalid_quantity', 'Choose between 1 and 20 rooms.')] }
    if (!a.ratePlan.active) return { ok: false, errors: [err('no_rate', 'No active rate is configured for this accommodation.')] }
    startDate = req.checkIn
    nights = nightsBetween(req.checkIn, req.checkOut)
    const nightList = eachNight(req.checkIn, req.checkOut)

    if (people > a.max_guests * req.rooms) errors.push(err('capacity', `This accommodation sleeps up to ${a.max_guests} guests per room.`))
    const seasonMinStay = Math.max(
      a.min_nights,
      ...a.seasonalRates.filter((s) => nightList.some((n) => s.start_date <= n && n <= s.end_date)).map((s) => s.min_stay ?? 0),
    )
    if (nights < seasonMinStay) errors.push(err('min_stay', `A minimum stay of ${seasonMinStay} night(s) applies to these dates.`))
    if (a.max_nights != null && nights > a.max_nights) errors.push(err('max_stay', `The maximum stay is ${a.max_nights} night(s).`))

    // Room nights: group identical consecutive-rate nights for readable lines.
    const byKey = new Map<string, QuoteLine>()
    for (const n of nightList) {
      const { rate, label } = nightlyRate(n, a.ratePlan, a.seasonalRates, settings.weekendNights)
      const key = `${label}|${rate}`
      const existing = byKey.get(key)
      if (existing) {
        existing.quantity += req.rooms
        existing.total_minor += rate * req.rooms
      } else {
        byKey.set(key, {
          kind: 'room_night',
          description: `${a.name} — ${label}`,
          quantity: req.rooms,
          unit_minor: rate,
          total_minor: rate * req.rooms,
          date: n,
        })
      }
    }
    lines.push(...byKey.values())

    // Extra guests beyond the per-room included allowance (adults occupy included places first).
    const included = req.rooms * a.ratePlan.included_guests
    const adultsIncluded = Math.min(req.adults, included)
    const childrenIncluded = Math.min(req.children, included - adultsIncluded)
    const extraAdults = req.adults - adultsIncluded
    const extraChildren = req.children - childrenIncluded
    if (extraAdults > 0 && a.ratePlan.extra_adult_minor > 0)
      lines.push({ kind: 'extra_adult', description: 'Additional adult (per night)', quantity: extraAdults * nights, unit_minor: a.ratePlan.extra_adult_minor, total_minor: extraAdults * nights * a.ratePlan.extra_adult_minor })
    if (extraChildren > 0 && a.ratePlan.extra_child_minor > 0)
      lines.push({ kind: 'extra_child', description: 'Additional child (per night)', quantity: extraChildren * nights, unit_minor: a.ratePlan.extra_child_minor, total_minor: extraChildren * nights * a.ratePlan.extra_child_minor })
  } else if (req.category === 'experience') {
    const x = ctx.experience
    const s = ctx.session
    if (!x || !s || s.experience_id !== x.id) return { ok: false, errors: [err('not_found', 'Experience or session not found.')] }
    if (s.status !== 'open' || s.starts_at < (ctx.now ?? new Date()).toISOString())
      return { ok: false, errors: [err('session_unavailable', 'That session is no longer available.')] }
    startDate = s.starts_at.slice(0, 10)
    if (people < x.min_participants) errors.push(err('min_participants', `A minimum of ${x.min_participants} participant(s) is required.`))
    if (people > x.max_participants) errors.push(err('max_participants', `A maximum of ${x.max_participants} participants is allowed.`))
    const adultPrice = s.price_override_minor ?? x.price_minor
    const childPrice = s.price_override_minor ?? x.child_price_minor ?? x.price_minor
    lines.push({ kind: 'participant', description: `${x.name} — adult`, quantity: req.adults, unit_minor: adultPrice, total_minor: req.adults * adultPrice })
    if (req.children > 0)
      lines.push({ kind: 'participant', description: `${x.name} — child`, quantity: req.children, unit_minor: childPrice, total_minor: req.children * childPrice })
  } else {
    const p = ctx.pkg
    const d = ctx.departure
    if (!p || !d || d.package_id !== p.id) return { ok: false, errors: [err('not_found', 'Package or departure not found.')] }
    if (d.status !== 'open') return { ok: false, errors: [err('departure_unavailable', 'That departure is no longer available.')] }
    if (d.departs_on < nowDate || (d.booking_closes_on && d.booking_closes_on < nowDate))
      return { ok: false, errors: [err('booking_closed', 'Booking for that departure has closed.')] }
    startDate = d.departs_on
    if (people < p.min_travellers) errors.push(err('min_participants', `A minimum of ${p.min_travellers} traveller(s) is required.`))
    if (people > p.max_travellers) errors.push(err('max_participants', `A maximum of ${p.max_travellers} travellers is allowed.`))
    const adultPrice = d.price_override_minor ?? p.price_per_person_minor
    const childPrice = d.price_override_minor ?? p.child_price_minor ?? p.price_per_person_minor
    lines.push({ kind: 'traveller', description: `${p.name} — adult`, quantity: req.adults, unit_minor: adultPrice, total_minor: req.adults * adultPrice })
    if (req.children > 0)
      lines.push({ kind: 'traveller', description: `${p.name} — child`, quantity: req.children, unit_minor: childPrice, total_minor: req.children * childPrice })
    const singles = req.singleRooms ?? 0
    if (singles < 0 || singles > req.adults) errors.push(err('invalid_quantity', 'Single-room count is invalid.'))
    else if (singles > 0 && p.single_supplement_minor > 0)
      lines.push({ kind: 'supplement', description: 'Single room supplement', quantity: singles, unit_minor: p.single_supplement_minor, total_minor: singles * p.single_supplement_minor })
  }

  lines.push(...priceExtras(req.extras, ctx.extras, people, nights ?? 1, errors))
  if (errors.length) return { ok: false, errors }

  const subtotal = lines.reduce((sum, l) => sum + l.total_minor, 0)
  let discount = 0
  let promo: Quote['promo'] = null
  const code = req.promoCode?.trim()
  if (code) {
    const problem = validatePromotion(ctx.promotion, req.category, subtotal, ctx.userRedemptions ?? 0, nowDate)
    if (problem) return { ok: false, errors: [problem] }
    discount = computeDiscount(ctx.promotion!, subtotal)
    promo = { code: ctx.promotion!.code, description: ctx.promotion!.discount_type === 'percent' ? `${ctx.promotion!.discount_value}% off` : 'Promotional discount' }
  }
  const t = computeTotals(subtotal, discount, settings)
  const dep = computeDeposit(t.total, startDate, settings, nowDate)
  return {
    ok: true,
    quote: {
      currency: settings.currency,
      lines,
      subtotal_minor: t.subtotal,
      discount_minor: t.discount,
      promo,
      service_charge_minor: t.service,
      tax_minor: t.tax,
      tax_inclusive: settings.taxInclusive,
      total_minor: t.total,
      deposit_minor: dep.deposit,
      balance_minor: t.total - dep.deposit,
      deposit_applied: dep.applied,
      nights,
      startDate,
    },
  }
}

/** Lowest nightly rate (for "from KES x" labels). */
export function startingRate(plans: { base_rate_minor: number; active: boolean }[], seasonal: { rate_minor: number }[] = []): number | null {
  const rates = [...plans.filter((p) => p.active).map((p) => p.base_rate_minor), ...seasonal.map((s) => s.rate_minor)]
  return rates.length ? Math.min(...rates) : null
}
