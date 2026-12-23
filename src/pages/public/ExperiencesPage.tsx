import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Container } from '@/components/ui/Layout'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { SelectField } from '@/components/ui/Field'
import { ExperienceCard } from '@/components/catalogue/cards'
import { useCategories, useExperiences } from '@/hooks/queries'
import { useSeo } from '@/hooks/useSeo'
import { plural } from '@/lib/format'

export default function ExperiencesPage() {
  useSeo({ title: 'Experiences', description: 'Guided adventures, wellness, culture and family activities. Book a session online.' })
  const [sp, setSp] = useSearchParams()
  const xs = useExperiences(), cats = useCategories()
  const category = sp.get('category') ?? 'all', sort = sp.get('sort') ?? 'featured'
  const set = (k: string, v: string | null) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n, { replace: true }) }
  const list = useMemo(() => {
    let out = xs.data ?? []
    if (category !== 'all') out = out.filter((x) => x.category?.slug === category)
    return [...out].sort(sort === 'price-asc' ? (a, b) => a.price_minor - b.price_minor : sort === 'price-desc' ? (a, b) => b.price_minor - a.price_minor : (a, b) => Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order)
  }, [xs.data, category, sort])
  return (
    <>
      <header className="bg-sand pb-14 pt-16"><Container><PageHeader eyebrow="Experiences" title="Days worth remembering." intro="Choose an activity, pick an open session, and book per person." /></Container></header>
      <Container className="py-10">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
            {[{ slug: 'all', name: 'All' }, ...(cats.data?.experience ?? [])].map((c) => (
              <Button key={c.slug} size="sm" variant={category === c.slug ? 'primary' : 'outline'} aria-pressed={category === c.slug} onClick={() => set('category', c.slug === 'all' ? null : c.slug)}>{c.name}</Button>))}
          </div>
          <SelectField label="Sort by" hideLabel value={sort} onChange={(e) => set('sort', e.target.value === 'featured' ? null : e.target.value)} className="w-44 [&_select]:h-10 [&_select]:text-sm">
            <option value="featured">Featured</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></SelectField>
        </div>
        <p className="mb-6 text-sm text-muted" aria-live="polite">{xs.isLoading ? 'Loading…' : plural(list.length, 'experience')}</p>
        {xs.isLoading ? <div className="grid gap-8 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="aspect-[4/5]" />)}</div>
          : xs.error ? <ErrorState error={xs.error} onRetry={() => void xs.refetch()} />
          : list.length === 0 ? <EmptyState title="No experiences in this category" action={<Button variant="outline" onClick={() => setSp(new URLSearchParams())}>Show all</Button>} />
          : <div className="grid gap-x-8 gap-y-14 sm:grid-cols-2 xl:grid-cols-3">{list.map((x) => <ExperienceCard key={x.id} x={x} />)}</div>}
      </Container>
    </>
  )
}
