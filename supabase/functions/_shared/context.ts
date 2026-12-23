// Loads the rows the pure pricing engine needs from Postgres (service role) — the server is the only source of prices.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { DEFAULT_PRICING_SETTINGS, type PricingSettings, type QuoteRequest } from './types.ts'
import type { PricingContext } from './pricing.ts'
import { HttpError } from './http.ts'

export async function loadSettings(db: SupabaseClient): Promise<PricingSettings> {
  const { data } = await db.from('business_settings').select('value').eq('key', 'pricing').maybeSingle()
  return { ...DEFAULT_PRICING_SETTINGS, ...((data?.value as Partial<PricingSettings>) ?? {}) }
}

export async function loadPricingContext(db: SupabaseClient, req: QuoteRequest, userId: string | null): Promise<PricingContext> {
  const settings = await loadSettings(db)
  const { data: extras } = await db.from('extras').select('*').eq('active', true)
  const ctx: PricingContext = { settings, extras: extras ?? [] }

  const code = typeof req.promoCode === 'string' ? req.promoCode.trim() : ''
  if (code) {
    const { data: promo } = await db.from('promotions').select('*').ilike('code', code.replace(/[%_]/g, '')).maybeSingle()
    ctx.promotion = promo && promo.code.toLowerCase() === code.toLowerCase() ? promo : null
    if (ctx.promotion && userId) {
      const { count } = await db.from('promotion_redemptions').select('*', { count: 'exact', head: true }).eq('promotion_id', ctx.promotion.id).eq('user_id', userId)
      ctx.userRedemptions = count ?? 0
    }
  }
  if (req.category === 'accommodation') {
    const { data: acc } = await db.from('accommodations').select('*').eq('id', req.accommodationId).eq('status', 'published').maybeSingle()
    if (acc) {
      const { data: plans } = await db.from('rate_plans').select('*').eq('accommodation_id', acc.id).eq('active', true)
      const plan = (plans ?? []).sort((a, b) => Number(b.is_default) - Number(a.is_default))[0]
      if (plan) {
        const { data: seasonal } = await db.from('seasonal_rates').select('*').eq('rate_plan_id', plan.id)
        ctx.accommodation = { id: acc.id, name: acc.name, max_guests: acc.max_guests, min_nights: acc.min_nights, max_nights: acc.max_nights, ratePlan: plan, seasonalRates: seasonal ?? [] }
      }
    }
  } else if (req.category === 'experience') {
    const { data: x } = await db.from('experiences').select('*').eq('id', req.experienceId).eq('status', 'published').maybeSingle()
    const { data: s } = await db.from('experience_sessions').select('*').eq('id', req.sessionId).maybeSingle()
    ctx.experience = x
    ctx.session = s
  } else if (req.category === 'package') {
    const { data: p } = await db.from('packages').select('*').eq('id', req.packageId).eq('status', 'published').maybeSingle()
    const { data: d } = await db.from('package_departures').select('*').eq('id', req.departureId).maybeSingle()
    ctx.pkg = p
    ctx.departure = d
  } else {
    throw new HttpError('validation', 'Unknown booking category.')
  }
  return ctx
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** Shallow structural validation of an untrusted QuoteRequest (pricing re-validates semantics). */
export function parseQuoteRequest(raw: unknown): QuoteRequest {
  const r = raw as Record<string, unknown> | null
  if (!r || typeof r !== 'object') throw new HttpError('validation', 'Missing booking request.')
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN)
  const id = (v: unknown, label: string) => { if (typeof v !== 'string' || !UUID.test(v)) throw new HttpError('validation', `Invalid ${label}.`); return v }
  const extras = Array.isArray(r.extras) ? r.extras.slice(0, 20).map((e) => ({ extraId: id((e as Record<string, unknown>).extraId, 'extra'), quantity: num((e as Record<string, unknown>).quantity) })) : undefined
  const common = { adults: num(r.adults), children: num(r.children ?? 0), extras, promoCode: typeof r.promoCode === 'string' ? r.promoCode.slice(0, 40) : null }
  if (r.category === 'accommodation')
    return { category: 'accommodation', accommodationId: id(r.accommodationId, 'accommodation'), checkIn: String(r.checkIn), checkOut: String(r.checkOut), rooms: num(r.rooms ?? 1), ...common }
  if (r.category === 'experience') return { category: 'experience', experienceId: id(r.experienceId, 'experience'), sessionId: id(r.sessionId, 'session'), ...common }
  if (r.category === 'package') return { category: 'package', packageId: id(r.packageId, 'package'), departureId: id(r.departureId, 'departure'), singleRooms: num(r.singleRooms ?? 0), ...common }
  throw new HttpError('validation', 'Unknown booking category.')
}
