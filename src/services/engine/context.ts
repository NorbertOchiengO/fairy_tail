// Helpers that assemble pricing/availability inputs from table rows. Pure (no I/O) so they are shared by the
// demo backend and tests; the Edge Function builds the same shapes from Postgres rows.
import { DEFAULT_PRICING_SETTINGS, type AccommodationQuoteSource, type DepartureQuoteSource, type ExperienceQuoteSource, type PackageQuoteSource, type PricingSettings, type SessionQuoteSource } from '@shared/types.ts'
import type { Accommodation, BusinessSetting, Experience, ExperienceSession, Package, PackageDeparture, RatePlan, SeasonalRate } from '@/types/db'

export function pricingSettingsFrom(rows: Pick<BusinessSetting, 'key' | 'value'>[]): PricingSettings {
  const v = rows.find((r) => r.key === 'pricing')?.value ?? {}
  return { ...DEFAULT_PRICING_SETTINGS, ...(v as Partial<PricingSettings>) }
}

export function accommodationSource(acc: Accommodation, plans: RatePlan[], seasonal: SeasonalRate[]): AccommodationQuoteSource | null {
  const plan = plans.filter((p) => p.accommodation_id === acc.id && p.active).sort((a, b) => Number(b.is_default) - Number(a.is_default))[0]
  if (!plan) return null
  return {
    id: acc.id, name: acc.name, max_guests: acc.max_guests, min_nights: acc.min_nights, max_nights: acc.max_nights,
    ratePlan: plan, seasonalRates: seasonal.filter((s) => s.rate_plan_id === plan.id),
  }
}
export const experienceSource = (x: Experience): ExperienceQuoteSource => x
export const sessionSource = (s: ExperienceSession): SessionQuoteSource => s
export const packageSource = (p: Package): PackageQuoteSource => p
export const departureSource = (d: PackageDeparture): DepartureQuoteSource => d
