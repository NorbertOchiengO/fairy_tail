import { useParams } from 'react-router-dom'
import { Moon, Users, CalendarDays } from 'lucide-react'
import { Container } from '@/components/ui/Layout'
import { ErrorState, PageLoader } from '@/components/ui/Feedback'
import { ImageGallery } from '@/components/catalogue/ImageGallery'
import { PackageCard } from '@/components/catalogue/cards'
import { Breadcrumb, CheckList, DetailBlock, Fact, PolicyBlock, ReviewList } from '@/components/catalogue/Detail'
import { FavouriteButton } from '@/components/catalogue/FavouriteButton'
import { PackageBookingPanel } from '@/components/booking/BookingPanels'
import { usePackage, usePackages } from '@/hooks/queries'
import { useSeo } from '@/hooks/useSeo'
import { PACKAGE_TYPE_LABEL, plural, titleCase } from '@/lib/format'
import NotFoundPage from './NotFoundPage'

export default function PackageDetailPage() {
  const { slug } = useParams()
  const { data: p, isLoading, error, refetch } = usePackage(slug)
  const all = usePackages()
  useSeo({ title: p?.seo_title ?? p?.name ?? 'Package', description: p?.seo_description ?? p?.summary, image: p?.cover?.storage_path })
  if (isLoading) return <PageLoader />
  if (error) return <Container className="py-20"><ErrorState error={error} onRetry={() => void refetch()} /></Container>
  if (!p) return <NotFoundPage />
  const days = [...new Set(p.items.map((i) => i.day_number))]
  const similar = (all.data ?? []).filter((y) => y.id !== p.id).slice(0, 3)
  return (
    <>
      <Container><Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Packages', to: '/packages' }, { label: p.name }]} /><ImageGallery name={p.name} images={p.images} /></Container>
      <Container className="grid gap-12 pb-20 pt-10 lg:grid-cols-[1fr_390px] lg:gap-16">
        <div>
          <div className="flex items-start justify-between gap-4"><div><p className="eyebrow mb-3">{PACKAGE_TYPE_LABEL[p.package_type]}</p><h1 className="h1">{p.name}</h1></div><FavouriteButton kind="package" itemId={p.id} name={p.name} className="border border-line" /></div>
          <p className="lead mt-5">{p.summary}</p>
          <div className="mt-8 grid grid-cols-2 gap-6 border-y border-line py-6 sm:grid-cols-3">
            <Fact icon={<Moon className="size-5" />} label="Duration" value={plural(p.duration_nights, 'night')} /><Fact icon={<Users className="size-5" />} label="Travellers" value={`${p.min_travellers}–${p.max_travellers}`} /><Fact icon={<CalendarDays className="size-5" />} label="Departures" value={plural(p.departures.length, 'open date')} />
          </div>
          <DetailBlock title="About this package" className="border-t-0"><div className="prose-ft">{p.description.split('\n\n').map((t) => <p key={t}>{t}</p>)}</div></DetailBlock>
          <DetailBlock title="Itinerary" id="itinerary"><ol className="space-y-8">{days.map((d) => (
            <li key={d} className="grid gap-4 sm:grid-cols-[88px_1fr]"><p className="font-serif text-3xl text-accent">Day {d}</p>
              <div className="space-y-4 border-l border-line pl-6">{p.items.filter((i) => i.day_number === d).map((i) => <div key={i.id}><p className="font-medium">{i.title} <span className="ml-2 text-xs uppercase tracking-widest text-muted">{titleCase(i.kind)}</span></p><p className="mt-1 text-sm text-muted">{i.description}</p></div>)}</div></li>))}</ol></DetailBlock>
          <DetailBlock title="Inclusions & exclusions"><div className="grid gap-8 sm:grid-cols-2"><div><h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-success">Included</h3><CheckList cols={1} items={p.inclusions} /></div><div><h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-danger">Not included</h3><CheckList cols={1} items={p.exclusions} /></div></div></DetailBlock>
          {p.booking_requirements.length > 0 && <DetailBlock title="Booking requirements"><CheckList cols={1} items={p.booking_requirements} /></DetailBlock>}
          <DetailBlock title="Cancellation policy"><PolicyBlock policy={p.policy} /></DetailBlock>
          <DetailBlock title="Guest reviews"><ReviewList kind="package" itemId={p.id} /></DetailBlock>
        </div>
        <div><PackageBookingPanel p={p} /></div>
      </Container>
      {similar.length > 0 && <section className="bg-sand py-20"><Container><h2 className="h2 mb-12">Other getaways</h2><div className="grid gap-8 md:grid-cols-3">{similar.map((s) => <PackageCard key={s.id} p={s} />)}</div></Container></section>}
    </>
  )
}
