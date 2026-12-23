import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { SlidersHorizontal, Search } from 'lucide-react'
import { isISODate, today } from '@shared/dates.ts'
import { Container } from '@/components/ui/Layout'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge, EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Modal } from '@/components/ui/Modal'
import { SelectField, TextField, CheckboxField } from '@/components/ui/Field'
import { AccommodationCard } from '@/components/catalogue/cards'
import { DateRangeField } from '@/components/booking/DateRangeField'
import { GuestPicker } from '@/components/booking/GuestPicker'
import { useAccommodations, useAmenities, useCategories } from '@/hooks/queries'
import { useDebounce } from '@/hooks/useDebounce'
import { useSeo } from '@/hooks/useSeo'
import { api } from '@/services/api'
import { money, plural } from '@/lib/format'
import type { AccommodationView } from '@/services/catalog'

type Sort = 'featured' | 'price-asc' | 'price-desc' | 'capacity'
const num = (v: string | null, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d)

export default function AccommodationPage() {
  useSeo({ title: 'Accommodation', description: 'Lodges, suites, cottages and tented rooms. Search by dates, guests, price and amenities.' })
  const [sp, setSp] = useSearchParams()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const accs = useAccommodations()
  const cats = useCategories()
  const amenities = useAmenities()

  const checkIn = isISODate(sp.get('checkIn')) ? sp.get('checkIn')! : null
  const checkOut = isISODate(sp.get('checkOut')) ? sp.get('checkOut')! : null
  const adults = num(sp.get('adults'), 2), children = num(sp.get('children'), 0), rooms = num(sp.get('rooms'), 1)
  const category = sp.get('category') ?? 'all'
  const maxPrice = num(sp.get('maxPrice'), 0)
  const sort = (sp.get('sort') as Sort) ?? 'featured'
  const wanted = (sp.get('amenities') ?? '').split(',').filter(Boolean)
  const onlyAvailable = sp.get('available') === '1'
  const [qRaw, setQ] = useState(sp.get('q') ?? '')
  const q = useDebounce(qRaw)

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp)
    for (const [k, v] of Object.entries(patch)) (v == null || v === '' ? next.delete(k) : next.set(k, v))
    setSp(next, { replace: true })
  }
  const dates = checkIn && checkOut && checkOut > checkIn && checkIn >= today() ? { checkIn, checkOut } : null

  // Availability for the chosen dates, per accommodation (server-authoritative in Supabase mode).
  const avail = useQuery({
    queryKey: ['acc-availability', dates, adults, children, rooms, accs.data?.map((a) => a.id).join()],
    enabled: !!dates && !!accs.data,
    queryFn: async () => Object.fromEntries(await Promise.all(accs.data!.map(async (a) => {
      const r = await api.checkAvailability({ category: 'accommodation', accommodationId: a.id, ...dates!, adults, children, rooms })
      return [a.id, r] as const
    }))),
  })

  const list = useMemo(() => {
    let out: AccommodationView[] = accs.data ?? []
    if (q.trim()) { const s = q.toLowerCase(); out = out.filter((a) => `${a.name} ${a.summary} ${a.category?.name ?? ''}`.toLowerCase().includes(s)) }
    if (category !== 'all') out = out.filter((a) => a.category?.slug === category)
    out = out.filter((a) => a.max_guests * rooms >= adults + children)
    if (maxPrice) out = out.filter((a) => (a.fromRateMinor ?? Infinity) <= maxPrice * 100)
    if (wanted.length) out = out.filter((a) => wanted.every((w) => a.amenities.some((m) => m.slug === w)))
    if (dates && onlyAvailable && avail.data) out = out.filter((a) => avail.data![a.id]?.available)
    const price = (a: AccommodationView) => a.fromRateMinor ?? Infinity
    return [...out].sort(sort === 'price-asc' ? (a, b) => price(a) - price(b) : sort === 'price-desc' ? (a, b) => price(b) - price(a) : sort === 'capacity' ? (a, b) => b.max_guests - a.max_guests : (a, b) => Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order)
  }, [accs.data, q, category, adults, children, rooms, maxPrice, wanted.join(), dates, onlyAvailable, avail.data, sort])

  const stayQuery = dates ? `?checkIn=${dates.checkIn}&checkOut=${dates.checkOut}&adults=${adults}&children=${children}&rooms=${rooms}` : ''
  const maxSlider = Math.ceil(Math.max(0, ...(accs.data ?? []).map((a) => (a.fromRateMinor ?? 0) / 100)) / 5000) * 5000 || 50000
  const activeCount = (category !== 'all' ? 1 : 0) + (maxPrice ? 1 : 0) + wanted.length + (onlyAvailable ? 1 : 0)

  const Filters = (
    <div className="space-y-7">
      <SelectField label="Category" value={category} onChange={(e) => set({ category: e.target.value === 'all' ? null : e.target.value })}>
        <option value="all">All categories</option>{cats.data?.accommodation.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}</SelectField>
      <div>
        <label htmlFor="price" className="flex justify-between text-sm font-medium">Max nightly rate <span className="text-muted">{maxPrice ? money(maxPrice * 100) : 'Any'}</span></label>
        <input id="price" type="range" min={0} max={maxSlider} step={1000} value={maxPrice} onChange={(e) => set({ maxPrice: e.target.value === '0' ? null : e.target.value })} className="mt-3 w-full accent-[var(--accent-fill)]" aria-valuetext={maxPrice ? money(maxPrice * 100) : 'Any'} />
      </div>
      <fieldset><legend className="mb-3 text-sm font-medium">Amenities</legend>
        <div className="grid gap-2.5">{(amenities.data ?? []).filter((a) => ['wifi', 'pool', 'fireplace', 'bath', 'kitchenette', 'pets', 'breakfast', 'view'].includes(a.slug)).map((a) => (
          <CheckboxField key={a.id} label={a.name} checked={wanted.includes(a.slug)} onChange={(e) => set({ amenities: (e.target.checked ? [...wanted, a.slug] : wanted.filter((w) => w !== a.slug)).join(',') })} />))}</div></fieldset>
      {dates && <CheckboxField label="Only show available on my dates" checked={onlyAvailable} onChange={(e) => set({ available: e.target.checked ? '1' : null })} />}
      {activeCount > 0 && <Button variant="ghost" size="sm" onClick={() => setSp(new URLSearchParams([...sp].filter(([k]) => ['checkIn', 'checkOut', 'adults', 'children', 'rooms'].includes(k))), { replace: true })}>Clear filters</Button>}
    </div>
  )

  return (
    <>
      <header className="bg-sand pb-14 pt-16"><Container><PageHeader eyebrow="Accommodation" title="Find your place to stay." intro="Search by dates and party size, then narrow by category, price and amenities." /></Container></header>
      <Container className="py-10">
        <form role="search" aria-label="Search accommodation" onSubmit={(e) => e.preventDefault()} className="grid gap-2 border border-line bg-surface p-3 md:grid-cols-[1.3fr_1.4fr_1.2fr]">
          <DateRangeField label="Check-in → check-out" start={checkIn} end={checkOut} onChange={(s, e) => set({ checkIn: s, checkOut: e })} />
          <GuestPicker showRooms value={{ adults, children, rooms }} onChange={(g) => set({ adults: String(g.adults), children: String(g.children), rooms: String(g.rooms ?? 1) })} />
          <div className="relative"><Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden /><TextField label="Search accommodation" hideLabel placeholder="Search by name or feature" className="[&_input]:h-14 [&_input]:pl-11" value={qRaw} onChange={(e) => setQ(e.target.value)} /></div>
        </form>
        <div className="mt-8 grid gap-10 lg:grid-cols-[260px_1fr]">
          <aside className="hidden lg:block" aria-label="Filters"><h2 className="mb-5 font-serif text-2xl">Filters</h2>{Filters}</aside>
          <section aria-label="Results">
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-muted" aria-live="polite">{accs.isLoading ? 'Loading…' : `${plural(list.length, 'stay')} ${dates ? `for ${plural(adults + children, 'guest')}` : ''}`}
                {dates && avail.isFetching && <span className="ml-2">checking availability…</span>}</p>
              <div className="flex items-center gap-3">
                <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setFiltersOpen(true)} icon={<SlidersHorizontal className="size-4" aria-hidden />}>Filters{activeCount ? ` (${activeCount})` : ''}</Button>
                <SelectField label="Sort by" hideLabel value={sort} onChange={(e) => set({ sort: e.target.value === 'featured' ? null : e.target.value })} className="w-44 [&_select]:h-10 [&_select]:text-sm">
                  <option value="featured">Featured</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="capacity">Largest first</option></SelectField>
              </div>
            </div>
            {accs.isLoading ? <div className="grid gap-x-8 gap-y-14 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="aspect-[4/5]" />)}</div>
              : accs.error ? <ErrorState error={accs.error} onRetry={() => void accs.refetch()} />
              : list.length === 0 ? <EmptyState title="No stays match those filters" body="Try different dates, fewer filters or a smaller party." action={<Button variant="outline" onClick={() => setSp(new URLSearchParams(), { replace: true })}>Reset search</Button>} />
              : <div className="grid gap-x-8 gap-y-14 sm:grid-cols-2 xl:grid-cols-3">{list.map((a) => {
                const av = avail.data?.[a.id]
                return (
                  <div key={a.id} className="relative">
                    {dates && av && <div className="absolute left-3 top-14 z-10"><Badge tone={av.available ? 'success' : 'danger'} className="shadow">{av.available ? (av.remaining != null && av.remaining <= 2 ? `Only ${av.remaining} left` : 'Available') : 'Unavailable'}</Badge></div>}
                    <AccommodationCard a={a} query={stayQuery} />
                  </div>)
              })}</div>}
          </section>
        </div>
      </Container>
      <Modal open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters">{Filters}<Button className="mt-8 w-full" onClick={() => setFiltersOpen(false)}>Show {plural(list.length, 'result')}</Button></Modal>
    </>
  )
}
