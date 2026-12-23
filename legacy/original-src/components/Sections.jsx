import { SITE } from '../config/site'
import { IMG } from '../assets/images'
import { Heading, Reveal, Btn, Photo, waLink } from './ui'

const Section = ({ id, className = '', children }) => (
  <section id={id} className={`py-28 ${className}`}><div className="mx-auto max-w-6xl px-6">{children}</div></section>
)

export function Intro() {
  return (
    <Section>
      <div className="grid items-center gap-14 md:grid-cols-[1.05fr_.95fr]">
        <div>
          <Heading eyebrow="Welcome" lead="Tucked into the hills, we bring the whole escape together: quiet lodges, winding trails, a table big enough for everyone and a fire to end the day beside.">
            A hideaway, <em>far from</em> the everyday.
          </Heading>
          <Reveal delay={0.15} className="mt-8 flex flex-wrap gap-10">
            {SITE.stats.map(([b, s]) => (
              <div key={s}><b className="block font-serif text-5xl font-light text-gold">{b}</b>
                <small className="text-xs uppercase tracking-widest text-muted">{s}</small></div>
            ))}
          </Reveal>
        </div>
        <Reveal className="relative h-[420px] md:h-[520px]">
          <Photo src={IMG.valley} alt="Sunlit valley landscape" className="absolute left-0 top-0 h-[78%] w-[68%] rounded-3xl object-cover shadow-2xl" />
          <Photo src={IMG.forest} alt="Sunlight through a calm forest" className="absolute bottom-0 right-0 h-[56%] w-[56%] rounded-3xl border-[6px] border-background object-cover shadow-2xl" />
        </Reveal>
      </div>
    </Section>
  )
}

export function Stay() {
  return (
    <Section id="stay" className="bg-sand">
      <Heading eyebrow="Stay" lead="Three lodge styles, each with its own mood and the same promise: a proper night’s rest.">
        Rest where the <em>valley</em> begins.
      </Heading>
      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {SITE.stay.map((s, i) => (
          <Reveal key={s.title} delay={i * 0.1}>
            <article className="group overflow-hidden rounded-3xl border border-border bg-card transition duration-500 hover:-translate-y-2 hover:shadow-2xl">
              <div className="aspect-[4/3] overflow-hidden"><Photo src={IMG[s.img]} alt={s.title} className="size-full object-cover transition duration-1000 group-hover:scale-110" /></div>
              <div className="p-6">
                <h3 className="mb-1.5 text-3xl font-medium">{s.title}</h3>
                <p className="text-[15px] text-muted">{s.text}</p>
                <div className="mt-4 flex flex-wrap gap-2">{s.tags.map(t => <span key={t} className="rounded-full border border-border px-3 py-1 text-xs text-muted">{t}</span>)}</div>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </Section>
  )
}

export function Events() {
  return (
    <Section id="events">
      <Heading eyebrow="Gatherings" lead="Ceremonies on the hilltop, long tables by the water and a team that sets the scene so you can enjoy the day.">
        Moments worth <em>gathering</em> for.
      </Heading>
      <Reveal className="mt-12 grid auto-rows-[200px] grid-cols-2 gap-3.5 md:grid-cols-4">
        {SITE.events.map(e => (
          <figure key={e.title} className={`group relative overflow-hidden rounded-2xl ${e.cls || ''}`}>
            <Photo src={IMG[e.img]} alt={e.title} className="size-full object-cover transition duration-[1400ms] group-hover:scale-110" />
            <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-5 pb-4 pt-12 font-serif text-2xl font-medium text-white">{e.title}</figcaption>
          </figure>
        ))}
      </Reveal>
      <Reveal className="mt-7 flex flex-wrap gap-2.5">
        {SITE.eventChips.map(c => <span key={c} className="rounded-full bg-ink px-5 py-2 text-[13px] tracking-wide text-gold-light">{c}</span>)}
      </Reveal>
    </Section>
  )
}

export function Experiences() {
  return (
    <Section id="experiences" className="bg-ink text-[#e9ecfa]">
      <Heading eyebrow="Adventures" lead="Pick a quest, or follow your curiosity.">Every day, a <em>new quest.</em></Heading>
      <div className="mt-12 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {SITE.experiences.map((x, i) => (
          <Reveal key={x.title} delay={i * 0.08}>
            <div className="group relative aspect-[3/4] overflow-hidden rounded-3xl">
              <Photo src={IMG[x.img]} alt={x.title} className="size-full object-cover transition duration-[1400ms] group-hover:scale-110" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-5 pt-20">
                <h3 className="text-3xl font-medium text-white">{x.title}</h3><p className="text-sm leading-snug text-[#c3cbea]">{x.text}</p>
              </div>
            </div>
          </Reveal>
        ))}
      </div>
      <Reveal className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#27305a] px-8 py-6">
        <span className="font-serif text-3xl text-gold-light">The Quest Board</span><p className="text-[#9aa3c9]">{SITE.quests}</p>
      </Reveal>
    </Section>
  )
}

export function Dining() {
  const [a, b, c] = SITE.dining.images
  return (
    <Section id="dining">
      <div className="grid items-center gap-14 md:grid-cols-2">
        <div>
          <Heading eyebrow="Gather" lead={SITE.dining.lead}>Good food, <em>shared</em> generously.</Heading>
          <ul className="mt-6">
            {SITE.dining.items.map(([t, d]) => (
              <li key={t} className="flex justify-between gap-4 border-b border-dashed border-border py-3.5">
                <b className="font-serif text-2xl font-medium">{t}</b><span className="text-right text-sm text-muted">{d}</span>
              </li>
            ))}
          </ul>
        </div>
        <Reveal className="grid grid-cols-2 gap-3">
          <Photo src={IMG[a]} alt="Light-filled gathering space" className="row-span-2 size-full rounded-2xl object-cover" />
          <Photo src={IMG[b]} alt="Tall trees" className="aspect-[4/3] w-full rounded-2xl object-cover" />
          <Photo src={IMG[c]} alt="Leaves in the light" className="aspect-[4/3] w-full rounded-2xl object-cover" />
        </Reveal>
      </div>
    </Section>
  )
}

export function Rating() {
  return (
    <Section className="bg-sand">
      <Reveal className="text-center">
        <span className="text-xs uppercase tracking-luxury text-gold">Our promise</span>
        <blockquote className="mx-auto my-5 max-w-3xl font-serif text-4xl font-light italic leading-tight md:text-6xl">{SITE.quote}</blockquote>
      </Reveal>
    </Section>
  )
}

export function Visit() {
  const cards = [['Location', SITE.location], ['Call or WhatsApp', SITE.phone], ['Getting here', SITE.getting]]
  const href = SITE.whatsapp ? waLink(SITE.whatsapp, `Hello ${SITE.name} ${SITE.suffix}, I would like to make an enquiry.`) : '#enquire'
  return (
    <Section id="visit">
      <Heading eyebrow="Visit">Find your <em>way here.</em></Heading>
      <Reveal className="mt-10 grid gap-4 md:grid-cols-3">
        {cards.map(([t, v]) => (
          <div key={t} className="rounded-2xl border border-border bg-card p-6">
            <small className="mb-2 block text-[11px] uppercase tracking-[.2em] text-gold">{t}</small>{v}
          </div>
        ))}
      </Reveal>
      <Reveal className="mt-8"><Btn href={href} {...(SITE.whatsapp ? { target: '_blank', rel: 'noreferrer' } : {})}>{SITE.whatsapp ? 'Message us on WhatsApp' : 'Plan your visit'}</Btn></Reveal>
    </Section>
  )
}
