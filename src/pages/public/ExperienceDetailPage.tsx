import { useParams } from 'react-router-dom'
import { Clock, MapPin, ShieldAlert, Users } from 'lucide-react'
import { Container } from '@/components/ui/Layout'
import { ErrorState, PageLoader } from '@/components/ui/Feedback'
import { ImageGallery } from '@/components/catalogue/ImageGallery'
import { ExperienceCard } from '@/components/catalogue/cards'
import { Breadcrumb, CheckList, DetailBlock, Fact, PolicyBlock, ReviewList } from '@/components/catalogue/Detail'
import { FavouriteButton } from '@/components/catalogue/FavouriteButton'
import { ExperienceBookingPanel } from '@/components/booking/BookingPanels'
import { useExperience, useExperiences } from '@/hooks/queries'
import { useSeo } from '@/hooks/useSeo'
import { fmtDuration } from '@/lib/format'
import NotFoundPage from './NotFoundPage'

export default function ExperienceDetailPage() {
  const { slug } = useParams()
  const { data: x, isLoading, error, refetch } = useExperience(slug)
  const all = useExperiences()
  useSeo({ title: x?.seo_title ?? x?.name ?? 'Experience', description: x?.seo_description ?? x?.summary, image: x?.cover?.storage_path })
  if (isLoading) return <PageLoader />
  if (error) return <Container className="py-20"><ErrorState error={error} onRetry={() => void refetch()} /></Container>
  if (!x) return <NotFoundPage />
  const similar = (all.data ?? []).filter((y) => y.id !== x.id).sort((a, b) => Number(b.category_id === x.category_id) - Number(a.category_id === x.category_id)).slice(0, 3)
  return (
    <>
      <Container><Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Experiences', to: '/experiences' }, { label: x.name }]} /><ImageGallery name={x.name} images={x.images} /></Container>
      <Container className="grid gap-12 pb-20 pt-10 lg:grid-cols-[1fr_390px] lg:gap-16">
        <div>
          <div className="flex items-start justify-between gap-4"><div>{x.category && <p className="eyebrow mb-3">{x.category.name}</p>}<h1 className="h1">{x.name}</h1></div><FavouriteButton kind="experience" itemId={x.id} name={x.name} className="border border-line" /></div>
          <p className="lead mt-5">{x.summary}</p>
          <div className="mt-8 grid grid-cols-2 gap-6 border-y border-line py-6 sm:grid-cols-4">
            <Fact icon={<Clock className="size-5" />} label="Duration" value={fmtDuration(x.duration_minutes)} /><Fact icon={<MapPin className="size-5" />} label="Meeting point" value={x.location} />
            <Fact icon={<Users className="size-5" />} label="Group size" value={`${x.min_participants}–${x.max_participants}`} /><Fact icon={<ShieldAlert className="size-5" />} label="Minimum age" value={x.min_age ? `${x.min_age}+` : 'All ages'} />
          </div>
          <DetailBlock title="About this experience" className="border-t-0"><div className="prose-ft">{x.description.split('\n\n').map((p) => <p key={p}>{p}</p>)}</div></DetailBlock>
          <DetailBlock title="What’s included"><CheckList items={x.includes} /></DetailBlock>
          {x.requirements.length > 0 && <DetailBlock title="Requirements"><CheckList items={x.requirements} cols={1} /></DetailBlock>}
          <DetailBlock title="Cancellation policy"><PolicyBlock policy={x.policy} /></DetailBlock>
          <DetailBlock title="Guest reviews"><ReviewList kind="experience" itemId={x.id} /></DetailBlock>
        </div>
        <div><ExperienceBookingPanel x={x} /></div>
      </Container>
      {similar.length > 0 && <section className="bg-sand py-20"><Container><h2 className="h2 mb-12">More to explore</h2><div className="grid gap-8 md:grid-cols-3">{similar.map((s) => <ExperienceCard key={s.id} x={s} />)}</div></Container></section>}
    </>
  )
}
