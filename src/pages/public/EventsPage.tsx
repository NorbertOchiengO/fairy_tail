import { Container, Section, SectionHeading } from '@/components/ui/Layout'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState, Skeleton, Badge } from '@/components/ui/Feedback'
import { Media } from '@/components/media/Media'
import { EventEnquiryForm } from '@/components/forms/PublicForms'
import { useEvents } from '@/hooks/queries'
import { LOCAL_PHOTOS } from '@/data/localPhotos'
import { Reveal } from '@/components/ui/Reveal'
import { useSeo } from '@/hooks/useSeo'
import { EVENT_TYPE_LABEL, money } from '@/lib/format'

const PLAN: [string, string, string][] = [['Weddings', 'marquee-white', 'weddings'], ['Birthdays', 'family-party', 'birthdays-milestones'], ['Corporate retreats', 'hall-wood', 'corporate-retreats'], ['Conferences', 'hall-modern', 'conferences-workshops']]

export default function EventsPage() {
  useSeo({ title: 'Events & Celebrations', description: 'Weddings, retreats, conferences and private celebrations. Request a quotation.' })
  const ev = useEvents()
  return (
    <>
      <PageHeader eyebrow="Weddings & Events" title="Gather somewhere memorable." intro="Choose a venue, tell us your plans and we will send a tailored quotation. Events are quoted, not priced online." />
      <section aria-labelledby="plan-h" className="bg-background py-16 sm:py-20">
        <Container>
          <h2 id="plan-h" className="h2">What you can plan</h2>
          <ul className="mt-10 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {PLAN.map(([label, slug, anchor]) => (
              <Reveal as="li" key={label}><a href={`#${anchor}`} className="group block">
                <div className="aspect-[4/5] overflow-hidden rounded-[18px]"><Media src={`photo:${slug}`} alt={LOCAL_PHOTOS[slug]?.alt ?? ''} sizes="(min-width:1024px) 22vw, 45vw" className="transition-transform duration-[600ms] ease-out group-hover:scale-[1.04]" /></div>
                <p className="mt-3 flex min-h-11 items-center font-serif text-2xl">{label}</p></a></Reveal>
            ))}
          </ul>
          <ul className="mt-6 grid grid-cols-3 gap-3 sm:gap-6">
            {['ceremony-chairs', 'lakeside-aerial', 'rustic-hall'].map((slug) => <li key={slug} className="aspect-[4/3] overflow-hidden rounded-[14px]"><Media src={`photo:${slug}`} alt={LOCAL_PHOTOS[slug]?.alt ?? ''} sizes="30vw" /></li>)}
          </ul>
        </Container>
      </section>
      <Container className="space-y-20 py-16">
        {ev.isLoading && <Skeleton className="h-72" />}
        {ev.error && <ErrorState error={ev.error} onRetry={() => void ev.refetch()} />}
        {ev.data?.map((e, i) => (
          <article key={e.id} id={e.slug} className="grid items-center gap-10 lg:grid-cols-2">
            <div className={`relative aspect-[4/3] overflow-hidden rounded-xl ${i % 2 ? 'lg:order-2' : ''}`}><Media src={e.image_path} alt={e.image_alt ?? ''} className="absolute inset-0" sizes="(min-width:1024px) 50vw, 100vw" /></div>
            <div><Badge>{EVENT_TYPE_LABEL[e.event_type]}</Badge><h2 className="h2 mt-3">{e.name}</h2><p className="lead mt-3">{e.summary}</p><p className="mt-4 text-muted">{e.description}</p>
              <p className="mt-4 text-sm">{e.min_guests}–{e.max_guests} guests{e.starting_price_minor != null && <> · from {money(e.starting_price_minor)}</>}</p>
              <ul className="mt-4 flex flex-wrap gap-2 text-sm text-muted">{e.facilities.map((f) => <li key={f} className="rounded-full border border-line px-3 py-1">{f}</li>)}</ul></div>
          </article>))}
      </Container>
      <Section id="quote" tone="sand"><Container narrow><SectionHeading eyebrow="Quotation" title="Request a quotation." /><div className="mt-10"><EventEnquiryForm /></div></Container></Section>
    </>
  )
}
