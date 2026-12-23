// Catalogue loaders: join normalised tables into view models. Works identically on both backends
// (RLS exposes only published rows to the public in Supabase mode).
import { startingRate } from '@shared/pricing.ts'
import { store, eq, inList } from './store'
import { CONTENT_DEFAULTS, type ContentKey, type ContentOf } from '@/config/contentDefaults'
import type * as DB from '@/types/db'

export type AccommodationView = DB.Accommodation & {
  category: DB.AccommodationCategory | null; images: DB.AccommodationImage[]; cover: DB.AccommodationImage | undefined; amenities: DB.Amenity[]
  ratePlan: DB.RatePlan | null; seasonalRates: DB.SeasonalRate[]; units: DB.AccommodationUnit[]; fromRateMinor: number | null; policy: DB.CancellationPolicy | null
}
export type ExperienceView = DB.Experience & {
  category: DB.ExperienceCategory | null; images: DB.ExperienceImage[]; cover: DB.ExperienceImage | undefined; sessions: DB.ExperienceSession[]; policy: DB.CancellationPolicy | null
}
export type PackageView = DB.Package & {
  images: DB.PackageImage[]; cover: DB.PackageImage | undefined; items: DB.PackageItem[]; departures: DB.PackageDeparture[]; policy: DB.CancellationPolicy | null; fromPriceMinor: number
}
const by = <T,>(rows: T[], key: keyof T, id: unknown) => rows.filter((r) => r[key] === id)
const bySort = <T extends { sort_order: number }>(a: T, b: T) => a.sort_order - b.sort_order
const cover = <T extends { is_cover: boolean; sort_order: number }>(imgs: T[]) => imgs.find((i) => i.is_cover) ?? imgs[0]

export async function loadAccommodations(): Promise<AccommodationView[]> {
  const [accs, cats, imgs, amen, links, plans, seasonal, units, pols] = await Promise.all([
    store.list('accommodations', { filters: [eq('status', 'published')], order: [{ col: 'sort_order' }] }),
    store.list('accommodation_categories', { order: [{ col: 'sort_order' }] }), store.list('accommodation_images'), store.list('amenities', { order: [{ col: 'sort_order' }] }),
    store.list('accommodation_amenities'), store.list('rate_plans', { filters: [eq('active', true)] }), store.list('seasonal_rates'), store.list('accommodation_units', { filters: [eq('status', 'active')] }),
    store.list('cancellation_policies'),
  ])
  return accs.map((a) => {
    const images = by(imgs, 'accommodation_id', a.id).sort(bySort)
    const myPlans = by(plans, 'accommodation_id', a.id)
    const ratePlan = myPlans.find((p) => p.is_default) ?? myPlans[0] ?? null
    const ids = new Set(by(links, 'accommodation_id', a.id).map((l) => l.amenity_id))
    return {
      ...a, category: cats.find((c) => c.id === a.category_id) ?? null, images, cover: cover(images), amenities: amen.filter((m) => ids.has(m.id)),
      ratePlan, seasonalRates: ratePlan ? by(seasonal, 'rate_plan_id', ratePlan.id) : [], units: by(units, 'accommodation_id', a.id),
      fromRateMinor: startingRate(myPlans), policy: pols.find((p) => p.id === a.cancellation_policy_id) ?? null,
    }
  })
}
export async function loadExperiences(): Promise<ExperienceView[]> {
  const nowIso = new Date().toISOString()
  const [xs, cats, imgs, sessions, pols] = await Promise.all([
    store.list('experiences', { filters: [eq('status', 'published')], order: [{ col: 'sort_order' }] }), store.list('experience_categories', { order: [{ col: 'sort_order' }] }),
    store.list('experience_images'), store.list('experience_sessions', { filters: [eq('status', 'open'), { col: 'starts_at', op: 'gt', value: nowIso }], order: [{ col: 'starts_at' }] }), store.list('cancellation_policies'),
  ])
  return xs.map((x) => {
    const images = by(imgs, 'experience_id', x.id).sort(bySort)
    return { ...x, category: cats.find((c) => c.id === x.category_id) ?? null, images, cover: cover(images), sessions: by(sessions, 'experience_id', x.id), policy: pols.find((p) => p.id === x.cancellation_policy_id) ?? null }
  })
}
export async function loadPackages(): Promise<PackageView[]> {
  const today = new Date().toISOString().slice(0, 10)
  const [ps, imgs, items, deps, pols] = await Promise.all([
    store.list('packages', { filters: [eq('status', 'published')], order: [{ col: 'sort_order' }] }), store.list('package_images'), store.list('package_items'),
    store.list('package_departures', { filters: [eq('status', 'open'), { col: 'departs_on', op: 'gte', value: today }], order: [{ col: 'departs_on' }] }), store.list('cancellation_policies'),
  ])
  return ps.map((p) => {
    const images = by(imgs, 'package_id', p.id).sort(bySort)
    return {
      ...p, images, cover: cover(images), items: by(items, 'package_id', p.id).sort((a, b) => a.day_number - b.day_number || a.sort_order - b.sort_order),
      departures: by(deps, 'package_id', p.id), policy: pols.find((c) => c.id === p.cancellation_policy_id) ?? null, fromPriceMinor: p.price_per_person_minor,
    }
  })
}

/** Published CMS content merged over code defaults. Staff can request the draft with `preview`. */
export async function loadContent<K extends ContentKey>(key: K, preview = false): Promise<ContentOf<K>> {
  const rows = await store.list('site_content', { filters: [eq('key', key)] })
  const row = (preview ? rows.find((r) => r.status === 'draft') : undefined) ?? rows.find((r) => r.status === 'published')
  return { ...(CONTENT_DEFAULTS[key] as object), ...(row?.content ?? {}) } as ContentOf<K>
}

export async function loadFavourites(userId: string) {
  return store.list('favourites', { filters: [eq('user_id', userId)] })
}
export async function toggleFavourite(userId: string, kind: DB.Favourite['kind'], itemId: string, on: boolean) {
  if (on) await store.upsert('favourites', { user_id: userId, kind, item_id: itemId, created_at: new Date().toISOString() })
  else await store.removeWhere('favourites', [eq('user_id', userId), eq('kind', kind), eq('item_id', itemId)])
}
export async function loadReviews(kind: DB.Review['kind'], itemId: string) {
  return store.list('reviews', { filters: [eq('kind', kind), eq('item_id', itemId), eq('status', 'published')], order: [{ col: 'created_at', asc: false }] })
}
export async function loadPublishedReviews(limit = 6) {
  return store.list('reviews', { filters: [eq('status', 'published')], order: [{ col: 'created_at', asc: false }], limit })
}
export { inList }
