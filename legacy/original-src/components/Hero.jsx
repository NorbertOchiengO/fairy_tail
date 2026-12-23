import { useRef, useState, useMemo } from 'react'
import { motion, useScroll, useTransform } from 'motion/react'
import { SITE } from '../config/site'
import { IMG } from '../assets/images'
import { Btn, waLink } from './ui'

function Particles({ count = 22 }) {
  const dots = useMemo(() => Array.from({ length: count }, () => ({
    left: Math.random() * 100, dur: 9 + Math.random() * 10, delay: -Math.random() * 14,
  })), [count])
  return dots.map((d, i) => (
    <i key={i} className="pointer-events-none absolute bottom-0 z-[1] size-1.5 rounded-full bg-gold-light opacity-0"
      style={{ left: `${d.left}%`, animation: `float ${d.dur}s linear ${d.delay}s infinite` }} />
  ))
}

function EnquiryCard() {
  const [f, setF] = useState({ o: SITE.occasions[0], d: '', g: 2, n: '' })
  const [sent, setSent] = useState(false)
  const set = k => e => setF({ ...f, [k]: e.target.value })
  const submit = e => {
    e.preventDefault()
    const msg = `Hello ${SITE.name} ${SITE.suffix}, I'm ${f.n || 'a guest'}. I'd like to enquire about: ${f.o}. Date: ${f.d || 'to be confirmed'}. Guests: ${f.g}.`
    if (SITE.whatsapp) window.open(waLink(SITE.whatsapp, msg), '_blank')
    setSent(true)
  }
  const field = 'w-full rounded-xl border border-border bg-background px-3 py-2.5 text-[15px] normal-case tracking-normal text-foreground'
  const lab = 'grid gap-1.5 text-[11px] uppercase tracking-[.2em] text-muted'
  return (
    <form id="enquire" onSubmit={submit}
      className="mx-auto grid max-w-5xl grid-cols-2 items-end gap-3.5 rounded-t-3xl border border-border bg-card/90 p-5 shadow-2xl backdrop-blur-xl md:grid-cols-[repeat(4,1fr)_auto] md:p-6">
      <label className={lab}>Occasion<select className={field} value={f.o} onChange={set('o')}>{SITE.occasions.map(o => <option key={o}>{o}</option>)}</select></label>
      <label className={lab}>Date<input type="date" className={field} value={f.d} onChange={set('d')} /></label>
      <label className={lab}>Guests<input type="number" min="1" className={field} value={f.g} onChange={set('g')} /></label>
      <label className={lab}>Your name<input className={field} placeholder="Jane W." value={f.n} onChange={set('n')} /></label>
      <button type="submit" className="col-span-2 rounded-full bg-gold-light px-7 py-3.5 text-sm font-medium text-ink shadow-lg transition-transform hover:scale-105 md:col-span-1">{sent ? 'Request sent ✓' : SITE.whatsapp ? 'Enquire on WhatsApp' : 'Check availability'}</button>
    </form>
  )
}

export default function Hero() {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], ['0%', '24%'])
  const scale = useTransform(scrollYProgress, [0, 1], [1.05, 1.18])
  const cy = useTransform(scrollYProgress, [0, 1], ['0%', '30%'])
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0])
  const { words, eyebrow, sub } = SITE.hero

  return (
    <section id="home" ref={ref} className="relative min-h-svh overflow-hidden text-white">
      <motion.div style={{ y, scale, backgroundImage: `url(${IMG.hero})` }} className="absolute inset-0 bg-ink bg-cover bg-center" />
      <div className="absolute inset-0 bg-gradient-to-b from-ink/55 via-ink/20 to-ink/85" />
      <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />
      <Particles />
      <motion.div style={{ y: cy, opacity: fade }}
        className="relative z-10 mx-auto flex min-h-svh max-w-6xl flex-col justify-center px-6 pb-96 pt-32 md:pb-60">
        <motion.span initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 0.4 }}
          className="inline-flex items-center gap-3 text-xs font-medium uppercase tracking-luxury text-gold-light">
          <span className="h-px w-10 bg-gold-light/70" />{eyebrow}
        </motion.span>
        <h1 className="my-6 max-w-4xl text-6xl sm:text-8xl lg:text-9xl">
          {words.map((w, i) => (
            <motion.span key={w} className={`mr-4 inline-block ${i === 1 ? 'italic text-gold-light' : ''}`}
              initial={{ opacity: 0, y: 40, filter: 'blur(10px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 1, delay: 0.5 + i * 0.18, ease: [0.22, 1, 0.36, 1] }}>{w}</motion.span>
          ))}
        </h1>
        <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 1.2 }}
          className="max-w-lg text-lg text-white/80">{sub}</motion.p>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 1.4 }}
          className="mt-9 flex flex-wrap gap-3.5">
          <Btn href="#enquire">Plan Your Visit</Btn><Btn variant="ghost" href="#experiences">Explore Experiences</Btn>
        </motion.div>
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.1, delay: 1.6 }}
        className="absolute inset-x-0 bottom-0 z-20 px-4"><EnquiryCard /></motion.div>
    </section>
  )
}
