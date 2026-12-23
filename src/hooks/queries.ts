import { useQuery } from '@tanstack/react-query'
import { store, eq } from '@/services/store'
import { loadAccommodations, loadContent, loadExperiences, loadFavourites, loadPackages, loadPublishedReviews, loadReviews } from '@/services/catalog'
import type { ContentKey } from '@/config/contentDefaults'
import { pricingSettingsFrom } from '@/services/engine/context'
import type { Review } from '@/types/db'
import { useAuth } from '@/app/AuthProvider'

const STALE = 60_000
export const useAccommodations = () => useQuery({ queryKey: ['accommodations'], queryFn: loadAccommodations, staleTime: STALE })
export const useExperiences = () => useQuery({ queryKey: ['experiences'], queryFn: loadExperiences, staleTime: STALE })
export const usePackages = () => useQuery({ queryKey: ['packages'], queryFn: loadPackages, staleTime: STALE })
export function useAccommodation(slug?: string) {
  const q = useAccommodations()
  return { ...q, data: q.data?.find((a) => a.slug === slug) }
}
export function useExperience(slug?: string) {
  const q = useExperiences()
  return { ...q, data: q.data?.find((a) => a.slug === slug) }
}
export function usePackage(slug?: string) {
  const q = usePackages()
  return { ...q, data: q.data?.find((a) => a.slug === slug) }
}
export function useContent<K extends ContentKey>(key: K, preview = false) {
  return useQuery({ queryKey: ['content', key, preview], queryFn: () => loadContent(key, preview), staleTime: STALE })
}
export const useCategories = () => useQuery({ queryKey: ['categories'], staleTime: STALE, queryFn: async () => ({
  accommodation: await store.list('accommodation_categories', { order: [{ col: 'sort_order' }] }), experience: await store.list('experience_categories', { order: [{ col: 'sort_order' }] }),
}) })
export const useAmenities = () => useQuery({ queryKey: ['amenities'], staleTime: STALE, queryFn: () => store.list('amenities', { order: [{ col: 'sort_order' }] }) })
export const useExtras = () => useQuery({ queryKey: ['extras'], staleTime: STALE, queryFn: () => store.list('extras', { filters: [eq('active', true)] }) })
export const useFaqs = () => useQuery({ queryKey: ['faqs'], staleTime: STALE, queryFn: () => store.list('faqs', { filters: [eq('status', 'published')], order: [{ col: 'sort_order' }] }) })
export const useMenus = () => useQuery({ queryKey: ['menus'], staleTime: STALE, queryFn: async () => {
  const menus = await store.list('menus', { filters: [eq('status', 'published')], order: [{ col: 'sort_order' }] })
  const items = await store.list('menu_items', { order: [{ col: 'sort_order' }] })
  return menus.map((m) => ({ ...m, items: items.filter((i) => i.menu_id === m.id) }))
} })
export const useGalleries = () => useQuery({ queryKey: ['galleries'], staleTime: STALE, queryFn: async () => ({
  galleries: await store.list('galleries', { order: [{ col: 'sort_order' }] }), images: await store.list('gallery_images', { filters: [eq('status', 'published')], order: [{ col: 'sort_order' }] }),
}) })
export const useEvents = () => useQuery({ queryKey: ['events'], staleTime: STALE, queryFn: () => store.list('events', { filters: [eq('status', 'published')], order: [{ col: 'sort_order' }] }) })
export const useActivePromos = () => useQuery({ queryKey: ['promos-banner'], staleTime: STALE, queryFn: () => store.list('promotions', { filters: [eq('active', true), eq('show_banner', true)] }).catch(() => []) })
export const useReviews = (kind: Review['kind'], itemId?: string) => useQuery({ queryKey: ['reviews', kind, itemId], enabled: !!itemId, staleTime: STALE, queryFn: () => loadReviews(kind, itemId!) })
export const useHomeReviews = () => useQuery({ queryKey: ['reviews-home'], staleTime: STALE, queryFn: () => loadPublishedReviews(6) })
export const usePricingSettings = () => useQuery({ queryKey: ['pricing-settings'], staleTime: STALE, queryFn: async () => pricingSettingsFrom(await store.list('business_settings').catch(() => [])) })
export const useBusiness = () => useQuery({ queryKey: ['business'], staleTime: STALE, queryFn: async () => {
  const row = await store.first('business_settings', [eq('key', 'business')]).catch(() => null)
  return { name: 'Fairy Tail', isDemoContent: true, currency: 'KES', ...(row?.value ?? {}) } as { name: string; isDemoContent: boolean; currency: string }
} })
export function useFavourites() {
  const { user } = useAuth()
  return useQuery({ queryKey: ['favourites', user?.id], enabled: !!user, queryFn: () => loadFavourites(user!.id) })
}
