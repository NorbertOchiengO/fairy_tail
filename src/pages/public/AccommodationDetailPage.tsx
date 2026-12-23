import { Link, useParams } from 'react-router-dom'
import { BedDouble, Clock, LogOut, Maximize2, Users } from 'lucide-react'
import { Container } from '@/components/ui/Layout'
import { ErrorState, PageLoader } from '@/components/ui/Feedback'
import { ImageGallery } from '@/components/catalogue/ImageGallery'
import { AccommodationCard } from '@/components/catalogue/cards'
import { Breadcrumb, CheckList, DetailBlock, Fact, PolicyBlock, ReviewList } from '@/components/catalogue/Detail'
import { FavouriteButton } from '@/components/catalogue/FavouriteButton'
import { AccommodationBookingPanel } from '@/components/booking/BookingPanels'
import { useAccommodation, useAccommodations } from '@/hooks/queries'
import { useSeo } from '@/hooks/useSeo'
import NotFoundPage from './NotFoundPage'

export default function AccommodationDetailPage() {
  const { slug } = useParams()
  const { data: a, isLoading, error, refetch } = useAccommodation(slug)
  const all = useAccommodations()
  useSeo({ title: a?.seo_title ?? a?.name ?? 'Accommodation', description: a?.seo_description ?? a?.summary, image: a?.cover?.storage_path })
  if (isLoading) return <PageLoader />
  if (error) return <Container className="py-20"><ErrorState error={error} onRetry={() => void refetch()} /></Container>
  if (!a) return <NotFoundPage />
  const groups = [...new Set(a.amenities.map((m) => m.group_name ?? 'Other'))]
  const similar = (all.data ?? []).filter((x) => x.id !== a.id).sort((x, y) => Number(y.category_id === a.category_id) - Number(x.category_id === a.category_id)).slice(0, 3)
  return (
    <>
      <Container><Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Accommodation', to: '/accommodation' }, { label: a.name }]} />
        <ImageGallery name={a.name} images={a.images} /></Container>
      <Container className="grid gap-12 pb-20 pt-10 lg:grid-cols-[1fr_390px] lg:gap-16">
        <div>
          <div className="flex items-start justify-between gap-4"><div>{a.category && <p className="eyebrow mb-3">{a.category.name}</p>}<h1 className="h1">{a.name}</h1></div><FavouriteButton kind="accommodation" itemId={a.id} name={a.name} className="border border-line" /></div>
          <p className="lead mt-5">{a.summary}</p>
          <div className="mt-8 grid grid-cols-2 gap-6 border-y border-line py-6 sm:grid-cols-4">
            <Fact icon={<Users className="size-5" />} label="Sleeps" value={`Up to ${a.max_guests}`} /><Fact icon={<BedDouble className="size-5" />} label="Beds" value={a.bed_configuration ?? '—'} />
            <Fact icon={<Maximize2 className="size-5" />} label="Size" value={a.size_sqm ? `${a.size_sqm} m²` : '—'} /><Fact icon={<Clock className="size-5" />} label="Check-in" value={`from ${a.check_in_time}`} />
          </div>
          <DetailBlock title="About this stay" className="border-t-0"><div className="prose-ft">{a.description.split('\n\n').map((p) => <p key={p}>{p}</p>)}</div></DetailBlock>
          <DetailBlock title="Amenities" id="amenities">{groups.map((g) => <div key={g} className="mb-6"><h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted">{g}</h3><CheckList items={a.amenities.filter((m) => (m.group_name ?? 'Other') === g).map((m) => m.name)} /></div>)}</DetailBlock>
          {a.facilities.length > 0 && <DetailBlock title="Room facilities"><CheckList items={a.facilities} /></DetailBlock>}
          <DetailBlock title="Check-in & house rules"><p className="mb-4 flex items-center gap-2 text-sm"><LogOut className="size-4 text-accent" aria-hidden />Check-in from {a.check_in_time} · Check-out by {a.check_out_time} · Minimum stay {a.min_nights} night{a.min_nights > 1 ? 's' : ''}</p><CheckList items={a.house_rules} cols={1} /></DetailBlock>
          <DetailBlock title="Cancellation policy"><PolicyBlock policy={a.policy} /></DetailBlock>
          <DetailBlock title="Guest reviews"><ReviewList kind="accommodation" itemId={a.id} /></DetailBlock>
        </div>
        <div><AccommodationBookingPanel acc={a} /></div>
      </Container>
      {similar.length > 0 && <section className="bg-sand py-20"><Container><h2 className="h2 mb-12">You might also like</h2><div className="grid gap-8 md:grid-cols-3">{similar.map((s) => <AccommodationCard key={s.id} a={s} tall={false} />)}</div>
        <p className="mt-10 text-sm"><Link to="/accommodation" className="underline underline-offset-4">View all accommodation</Link></p></Container></section>}
    </>
  )
}
