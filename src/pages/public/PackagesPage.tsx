import { useMemo, useState } from 'react'
import { Container, Section, SectionHeading } from '@/components/ui/Layout'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { SelectField } from '@/components/ui/Field'
import { PackageCard } from '@/components/catalogue/cards'
import { ContactForm } from '@/components/forms/PublicForms'
import { usePackages } from '@/hooks/queries'
import { useSeo } from '@/hooks/useSeo'
import { plural } from '@/lib/format'

export default function PackagesPage() {
  useSeo({ title: 'Packages', description: 'Curated multi-day getaways with fixed departures, or ask us to design your own.' })
  const ps = usePackages()
  const [sort, setSort] = useState('featured')
  const list = useMemo(() => [...(ps.data ?? [])].sort(sort === 'price-asc' ? (a, b) => a.fromPriceMinor - b.fromPriceMinor : sort === 'price-desc' ? (a, b) => b.fromPriceMinor - a.fromPriceMinor : (a, b) => Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order), [ps.data, sort])
  return (
    <>
      <header className="bg-sand pb-14 pt-16"><Container><PageHeader eyebrow="Packages" title="Journeys, arranged." intro="Fixed-departure getaways with stays, meals and activities included — priced per person." /></Container></header>
      <Container className="py-10">
        <div className="mb-8 flex items-center justify-between gap-4">
          <p className="text-sm text-muted" aria-live="polite">{ps.isLoading ? 'Loading…' : plural(list.length, 'package')}</p>
          <SelectField label="Sort by" hideLabel value={sort} onChange={(e) => setSort(e.target.value)} className="w-44 [&_select]:h-10 [&_select]:text-sm"><option value="featured">Featured</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></SelectField>
        </div>
        {ps.isLoading ? <div className="grid gap-8 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="aspect-[4/5]" />)}</div>
          : ps.error ? <ErrorState error={ps.error} onRetry={() => void ps.refetch()} />
          : list.length === 0 ? <EmptyState title="No packages are open right now" />
          : <div className="grid gap-x-8 gap-y-14 sm:grid-cols-2 xl:grid-cols-3">{list.map((p) => <PackageCard key={p.id} p={p} />)}</div>}
      </Container>
      <Section id="custom" tone="sand"><Container narrow>
        <SectionHeading eyebrow="Bespoke" title="Want something different?" intro="Tell us your dates, party and wishes and our team will design a custom itinerary and quote." />
        <div className="mt-10"><ContactForm kind="custom_getaway" subject="Custom getaway enquiry" /></div>
      </Container></Section>
    </>
  )
}
