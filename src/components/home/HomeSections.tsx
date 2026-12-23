import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, MapPin, Quote, Star } from 'lucide-react'
import { Media } from '@/components/media/Media'
import { Container, SectionHeading } from '@/components/ui/Layout'
import { Reveal } from '@/components/ui/Reveal'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { LinkButton } from '@/components/ui/Button'
import { AccommodationCard, ExperienceCard, PackageCard } from '@/components/catalogue/cards'
import { useAccommodations, useBusiness, useContent, useExperiences, useHomeReviews, usePackages } from '@/hooks/queries'
import { LOCAL_PHOTOS } from '@/data/localPhotos'
import { gsap, useGSAP, SplitText } from '@/lib/gsap'
import { cn } from '@/lib/cn'

const alt = (slug: string) => LOCAL_PHOTOS[slug]?.alt ?? ''
const TextLink = ({ to, children, light }: { to: string; children: React.ReactNode; light?: boolean }) => (
  <Link to={to} className={cn('inline-flex min-h-11 items-center gap-2 text-[15px] font-medium underline decoration-champagne decoration-2 underline-offset-[6px] hover:text-accent', light && 'hover:!text-champagne')}>{children}<ArrowRight className="size-4" aria-hidden /></Link>
)
/** A framed local photograph. The wrapper clips the hover zoom. */
function Photo({ slug, className, sizes = '(min-width:1024px) 40vw, 90vw', ratio }: { slug: string; className?: string; sizes?: string; ratio?: string }) {
  return <div className={cn('group overflow-hidden rounded-[18px]', ratio, className)}><Media src={`photo:${slug}`} alt={alt(slug)} sizes={sizes} className="transition-transform duration-[600ms] ease-out group-hover:scale-[1.04]" /></div>
}
const CardsSkeleton = ({ n = 3 }: { n?: number }) => (
  <div className="grid gap-x-8 gap-y-14 md:grid-cols-2 lg:grid-cols-3">{Array.from({ length: n }, (_, i) => <div key={i}><Skeleton className="aspect-[4/5]" /><Skeleton className="mt-5 h-6 w-2/3" /><Skeleton className="mt-3 h-4 w-full" /></div>)}</div>
)
const SECTION = 'py-20 sm:py-28'

/* 2 · Welcome: one sentence whose words fill as you scroll */
export function Welcome() {
  const root = useRef<HTMLElement>(null)
  const sentence = useRef<HTMLParagraphElement>(null)
  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add({ ok: '(prefers-reduced-motion: no-preference)', wide: '(min-width: 1024px)' }, (ctx) => {
      const { ok, wide } = ctx.conditions as { ok: boolean; wide: boolean }
      if (!ok) return
      SplitText.create(sentence.current!, {
        type: 'words', autoSplit: true,
        onSplit: (self) => gsap.fromTo(self.words, { opacity: 0.22 }, { opacity: 1, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: sentence.current, start: 'top 78%', end: 'bottom 50%', scrub: 0.5 } }),
      })
      if (wide) gsap.utils.toArray<HTMLElement>('[data-parallax]').forEach((el) => gsap.fromTo(el, { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } }))
    })
    return () => mm.revert()
  }, { scope: root })
  return (
    <section ref={root} className={cn(SECTION, 'bg-background')}>
      <Container className="grid items-center gap-16 lg:grid-cols-[1.15fr_1fr] lg:gap-20">
        <p ref={sentence} className="font-serif text-[clamp(2rem,4.2vw,3.75rem)] font-normal leading-[1.08]">
          <span className="block max-w-[20ch]">Come for a meal.</span>
          <span className="block max-w-[20ch]">Stay for the weekend.</span>
          <span className="block max-w-[20ch]">Bring the family, or the whole guest list.</span>
        </p>
        <div className="grid grid-cols-[1.15fr_0.85fr] items-start gap-4 sm:gap-6">
          <div data-parallax className="overflow-hidden"><Photo slug="lawn-table" ratio="aspect-[4/5]" sizes="(min-width:1024px) 22vw, 50vw" /></div>
          <div data-parallax className="mt-16 overflow-hidden"><Photo slug="grill-board" ratio="aspect-square" sizes="(min-width:1024px) 16vw, 40vw" /></div>
        </div>
      </Container>
    </section>
  )
}

/* 3 · Dining */
export function DiningSection() {
  return (
    <section className={cn(SECTION, 'bg-surface')}>
      <Container className="grid items-center gap-14 lg:grid-cols-12 lg:gap-10">
        <Reveal className="lg:col-span-5">
          <h2 className="h2">Good food, shared.</h2>
          <p className="lead mt-5">Browse the menus, then reserve a table or ask about private dining.</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-2">
            <LinkButton to="/dining" variant="dark" size="lg">See the menus</LinkButton>
            <TextLink to="/dining#reserve">Reserve a table</TextLink>
          </div>
        </Reveal>
        <div className="grid grid-cols-[58fr_42fr] items-start gap-4 sm:gap-6 lg:col-span-7">
          <Reveal><Photo slug="grill-platter" ratio="aspect-[3/4]" sizes="(min-width:1024px) 28vw, 55vw" /></Reveal>
          <Reveal delay={0.1} className="mt-16"><Photo slug="tilapia-ugali" ratio="aspect-[3/4]" sizes="(min-width:1024px) 20vw, 40vw" /></Reveal>
        </div>
      </Container>
    </section>
  )
}

/* 4 · Weddings and celebrations (forest ground) */
export function WeddingsSection() {
  return (
    <section className={cn(SECTION, 'bg-[#53695b] text-ivory-soft')}>
      <Container className="grid items-center gap-14 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
        <Reveal className="relative pb-12 pr-6 sm:pr-10 lg:pb-14">
          <Photo slug="marquee-white" ratio="aspect-[3/2]" className="max-w-[880px]" sizes="(min-width:1024px) 56vw, 90vw" />
          <Photo slug="weddings-arch" ratio="aspect-[4/5]" className="absolute -bottom-0 right-0 w-[34%] border-[6px] border-[#53695b] shadow-[0_24px_60px_-24px_rgb(0_0_0/0.55)] lg:translate-x-6" sizes="20vw" />
        </Reveal>
        <Reveal delay={0.1}>
          <h2 className="h2">Weddings and celebrations.</h2>
          <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-ivory-soft/90">Tell us the date, the number of guests and the style you want. We will reply with options.</p>
          <LinkButton to="/events#quote" variant="light" size="lg" className="mt-8">Request a quote</LinkButton>
        </Reveal>
      </Container>
    </section>
  )
}

/* 5 · Meetings and conferences */
export function MeetingsSection() {
  return (
    <section className={cn(SECTION, 'bg-sand')}>
      <Container>
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-8">
          <Reveal><Photo slug="hall-wood" ratio="aspect-[4/3]" sizes="(min-width:1024px) 45vw, 90vw" /></Reveal>
          <Reveal delay={0.1}><Photo slug="hall-modern" ratio="aspect-[4/3]" sizes="(min-width:1024px) 45vw, 90vw" /></Reveal>
        </div>
        <Reveal className="mx-auto mt-12 max-w-xl text-center">
          <h2 className="h2">Meetings and conferences.</h2>
          <p className="lead mx-auto mt-5">Send us the date and the number of people. We will come back with a quote.</p>
          <LinkButton to="/events#quote" variant="dark" size="lg" className="mt-8">Request a quote</LinkButton>
        </Reveal>
      </Container>
    </section>
  )
}

/* 6 · Family and birthdays */
export function FamilySection() {
  return (
    <section className={cn(SECTION, 'bg-surface')}>
      <Container className="grid items-center gap-12 lg:grid-cols-2 lg:gap-24">
        <Reveal><Photo slug="family-party" ratio="aspect-[4/5]" className="mx-auto max-w-[460px]" sizes="(min-width:1024px) 36vw, 90vw" /></Reveal>
        <Reveal delay={0.1}>
          <h2 className="h2">Children are welcome.</h2>
          <p className="lead mt-5">Plan a birthday or a family day with us.</p>
          <LinkButton to="/events#quote" variant="dark" size="lg" className="mt-8">Plan a birthday</LinkButton>
        </Reveal>
      </Container>
    </section>
  )
}

/* 7 · Stay */
export function StaySection() {
  const { data, isLoading, error, refetch } = useAccommodations()
  const featured = (data ?? []).filter((a) => a.is_featured).slice(0, 3)
  return (
    <section className={cn(SECTION, 'bg-background')}>
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-6"><SectionHeading title="Rooms with a point of view." intro="Lodges, suites and cottages, each with its own mood and a proper night’s sleep." /><TextLink to="/accommodation">All accommodation</TextLink></div>
        <div className="mt-14">
          {isLoading ? <CardsSkeleton /> : error ? <ErrorState error={error} onRetry={() => void refetch()} /> : !featured.length ? <EmptyState title="Accommodation is being prepared" body="Featured stays will appear here once published." />
            : <ul className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-2 md:gap-x-8 md:gap-y-14 md:overflow-visible md:px-0 lg:grid-cols-3">
              {featured.map((a, i) => <Reveal as="li" key={a.id} delay={i * 0.1} className="w-[80%] shrink-0 snap-start sm:w-[55%] md:w-auto"><AccommodationCard a={a} /></Reveal>)}
            </ul>}
        </div>
      </Container>
    </section>
  )
}

/* 8 · Experiences and packages: one heading, two tabs */
export function ExperiencesPackages() {
  const [tab, setTab] = useState<'experiences' | 'packages'>('experiences')
  const ex = useExperiences()
  const pk = usePackages()
  const q = tab === 'experiences' ? ex : pk
  const exList = (ex.data ?? []).slice(0, 3)
  const pkList = (pk.data ?? []).filter((p) => p.is_featured).slice(0, 3)
  const tabs = [['experiences', 'Experiences'], ['packages', 'Packages']] as const
  const onKey = (e: React.KeyboardEvent) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setTab((t) => (t === 'experiences' ? 'packages' : 'experiences')) } }
  return (
    <section className={cn(SECTION, 'bg-sand')}>
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeading title="Make the stay bigger." intro="Guided experiences by the session, or a whole getaway arranged in one booking." />
          <TextLink to={tab === 'experiences' ? '/experiences' : '/packages'}>{tab === 'experiences' ? 'All experiences' : 'All packages'}</TextLink>
        </div>
        <div role="tablist" aria-label="Experiences or packages" onKeyDown={onKey} className="mt-10 flex gap-2">
          {tabs.map(([id, label]) => (
            <button key={id} role="tab" id={`ep-tab-${id}`} aria-selected={tab === id} aria-controls="ep-panel" tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}
              className={cn('min-h-11 rounded-full border px-5 text-sm font-medium transition-colors', tab === id ? 'border-midnight bg-midnight text-ivory-soft dark:border-ivory dark:bg-ivory dark:text-midnight' : 'border-line text-muted hover:border-foreground hover:text-foreground')}>{label}</button>
          ))}
        </div>
        <div id="ep-panel" role="tabpanel" aria-labelledby={`ep-tab-${tab}`} className="mt-12">
          {q.isLoading ? <CardsSkeleton /> : q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} />
            : tab === 'experiences'
              ? (!exList.length ? <EmptyState title="Experiences are being prepared" /> : <div className="grid gap-x-8 gap-y-14 md:grid-cols-2 lg:grid-cols-3">{exList.map((x) => <ExperienceCard key={x.id} x={x} tall={false} />)}</div>)
              : (!pkList.length ? <EmptyState title="Packages coming soon" /> : <div className="grid gap-x-8 gap-y-14 md:grid-cols-2 lg:grid-cols-3">{pkList.map((p) => <PackageCard key={p.id} p={p} />)}</div>)}
        </div>
      </Container>
    </section>
  )
}

/* 9 · Gallery mosaic */
export function GalleryMosaic() {
  const cells: [string, string][] = [
    ['weddings-night', 'col-span-2 row-span-2'], ['grill-platter', 'row-span-2'], ['ceremony-lawn', ''],
    ['kenyan-cuisine', ''], ['hall-modern', 'col-span-2'], ['weddings-arch', 'col-span-2'],
  ]
  return (
    <section className={cn(SECTION, 'on-midnight')}>
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-6"><SectionHeading title="A closer look." /><TextLink to="/gallery" light>Open the gallery</TextLink></div>
        <ul className="mt-12 grid auto-rows-[150px] grid-cols-2 gap-2 sm:auto-rows-[200px] md:auto-rows-[220px] md:grid-cols-4 md:gap-3">
          {cells.map(([slug, span]) => (
            <Reveal as="li" key={slug} className={cn('min-h-0', span)}>
              <Link to="/gallery" aria-label={`Open the gallery: ${alt(slug)}`} className="group block size-full overflow-hidden rounded-[14px]">
                <Media src={`photo:${slug}`} alt={alt(slug)} sizes="(min-width:1024px) 30vw, 50vw" className="transition-transform duration-[600ms] ease-out group-hover:scale-[1.04]" />
              </Link>
            </Reveal>
          ))}
        </ul>
      </Container>
    </section>
  )
}

/* Reviews: only when real approved reviews exist */
export function Testimonials() {
  const { data } = useHomeReviews()
  const { data: biz } = useBusiness()
  void biz
  if (!data?.length) return null
  return (
    <section className={cn(SECTION, 'bg-sand')}>
      <Container>
        <SectionHeading title="Kind words from our guests." />
        <ul className="mt-14 grid gap-10 md:grid-cols-3">
          {data.slice(0, 3).map((r) => (
            <li key={r.id} className="border-t border-foreground/20 pt-6"><Quote className="size-6 text-champagne" aria-hidden />
              <div className="mt-4 flex gap-0.5" role="img" aria-label={`${r.rating} out of 5 stars`}>{Array.from({ length: 5 }, (_, i) => <Star key={i} className={cn('size-4', i < r.rating ? 'fill-champagne text-champagne' : 'text-line')} aria-hidden />)}</div>
              <p className="mt-4 font-serif text-2xl leading-snug">“{r.title}”</p><p className="mt-3 text-sm leading-relaxed text-muted">{r.body}</p>
              <p className="mt-5 text-sm font-medium">{r.author_name}</p></li>))}
        </ul>
      </Container>
    </section>
  )
}

/* 10 · Visit */
export function LocationSection() {
  const { data: l } = useContent('location')
  const { data: c } = useContent('contact')
  const hasMap = c?.latitude != null && c?.longitude != null
  return (
    <section className={cn(SECTION, 'bg-background')}>
      <Container className="grid gap-12 lg:grid-cols-[1fr_1.2fr]">
        <Reveal><SectionHeading title={l?.heading ?? 'Find your way here.'} intro={l?.intro} />
          <p className="mt-8 flex gap-3 text-sm"><MapPin className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />{c?.address}</p>
          <ul className="mt-6 space-y-2 text-sm text-muted">{c?.directions.map((d) => <li key={d}>— {d}</li>)}</ul>
          <h3 className="mt-8 font-serif text-2xl">Nearby</h3>
          <ul className="mt-3 divide-y divide-line border-y border-line text-sm">{c?.nearby.map((n) => <li key={n.name} className="flex justify-between py-2.5"><span>{n.name}</span><span className="text-muted">{n.distance}</span></li>)}</ul>
          <LinkButton to="/contact" variant="dark" className="mt-8">Contact &amp; directions</LinkButton></Reveal>
        <div className="relative min-h-[360px] overflow-hidden rounded-[18px] bg-sand">
          {hasMap ? <iframe title="Map showing the resort location" className="absolute inset-0 size-full border-0" loading="lazy" referrerPolicy="no-referrer"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${c!.longitude! - 0.02}%2C${c!.latitude! - 0.012}%2C${c!.longitude! + 0.02}%2C${c!.latitude! + 0.012}&layer=mapnik&marker=${c!.latitude}%2C${c!.longitude}`} />
            : <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-midnight to-[#53695b] p-8 text-center text-ivory-soft"><p className="max-w-sm text-sm leading-relaxed">The map appears here once coordinates are added in Admin → Content → Contact.</p></div>}
        </div>
      </Container>
    </section>
  )
}

/* 11 · Final call to action */
export function FinalCta() {
  const { data: p } = useContent('home.promo')
  return (
    <section className={cn(SECTION, 'on-midnight text-center')}>
      <Container>
        <Reveal>
          <img src="/brand/lockup-960.webp" width={960} height={675} alt="Fairy Tail Resort & Restaurant" className="mx-auto h-auto w-full max-w-[320px]" loading="lazy" />
          <h2 className="h2 mx-auto mt-6 max-w-2xl">Escape the Ordinary, Embrace the Magic.</h2>
          {p?.enabled && p.code && <p className="mx-auto mt-5 text-ivory/80">{p.body} Code <strong className="rounded bg-champagne/20 px-2 py-0.5 font-mono text-champagne">{p.code}</strong></p>}
          <div className="mt-9 flex flex-wrap justify-center gap-3"><LinkButton to="/booking" size="lg">Book now</LinkButton><LinkButton to="/events" size="lg" variant="outline" className="!border-white/40 !text-ivory-soft hover:!bg-white/10">Ask about an event</LinkButton></div>
        </Reveal>
      </Container>
    </section>
  )
}
