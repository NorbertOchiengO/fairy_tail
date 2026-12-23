import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CalendarDays, Pause, Play } from 'lucide-react'
import { gsap, useGSAP, Observer, SplitText, REDUCED } from '@/lib/gsap'
import { clamp, frameBox, pullPerFrame, settle, type LayoutOpts } from '@/lib/momentsMath'
import { Media } from '@/components/media/Media'
import { Modal } from '@/components/ui/Modal'
import { LOCAL_PHOTOS } from '@/data/localPhotos'
import { BookingSearch } from './BookingSearch'
import { ReservePanel } from './ReservePanel'
import { btn } from '@/components/ui/Button'
import { cn } from '@/lib/cn'

interface Moment { label: string; slug: string; focal: string; action: string; to: string }
export const MOMENTS: Moment[] = [
  { label: 'Weddings', slug: 'weddings-night', focal: '50% 40%', action: 'Plan a wedding', to: '/events' },
  { label: 'Dining', slug: 'grill-platter', focal: '50% 50%', action: 'See the menus', to: '/dining' },
  { label: 'Celebrations', slug: 'ceremony-lawn', focal: '50% 60%', action: 'Plan an event', to: '/events' },
  { label: 'Family meals', slug: 'tilapia-ugali', focal: '50% 45%', action: 'See the menus', to: '/dining' },
  { label: 'Conferences', slug: 'hall-modern', focal: '50% 50%', action: 'Ask for a quote', to: '/events' },
  { label: 'Birthdays', slug: 'family-party', focal: '50% 45%', action: 'Plan a party', to: '/events' },
]
const N = MOMENTS.length
const TITLE_H = 46
const IDLE_MS = 10000
const STEP_MS = 7000

export function MomentsHero() {
  const root = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const copy = useRef<HTMLDivElement>(null)
  const h1 = useRef<HTMLHeadingElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const titles = useRef<HTMLUListElement>(null)
  const slots = useRef<(HTMLLIElement | null)[]>([])
  const nav = useNavigate()
  const st = useRef({ p: 0 })
  const dims = useRef({ W: 900, H: 700, opts: {} as LayoutOpts, baseW: 300, baseH: 400, phone: false })
  const last = useRef(0)
  const lastActive = useRef(0)
  const touched = useRef(performance.now())
  const reduced = useRef(false)
  const [active, setActive] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [isReduced, setIsReduced] = useState(false)
  const [dock, setDock] = useState(false)
  const playingRef = useRef(true)
  playingRef.current = playing

  /** The single paint function: reads st.p and writes transform, blur, opacity and z-index for every frame. */
  const paint = useCallback(() => {
    const { W, H, opts, baseW, baseH } = dims.current
    const p = st.current.p
    slots.current.forEach((el, i) => {
      if (!el) return
      const b = frameBox(i, p, W, H, opts)
      const s = b.h / baseH
      el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0) scale(${s.toFixed(4)})`
      el.style.setProperty('--s', s.toFixed(4))
      el.style.filter = reduced.current || b.blur < 0.05 ? 'none' : `blur(${b.blur.toFixed(2)}px)`
      el.style.opacity = String(+b.opacity.toFixed(3))
      el.style.zIndex = String(b.z)
      const hidden = b.opacity < 0.01 || (dims.current.phone && i - p > 3.4)
      el.style.visibility = hidden ? 'hidden' : 'visible'
    })
    const idx = settle(p, N)
    if (idx !== lastActive.current) { lastActive.current = idx; setActive(idx) }
  }, [])

  const { contextSafe } = useGSAP(() => undefined, { scope: root })
  const go = contextSafe((i: number, instant = false) => {
    const target = clamp(Math.round(i), 0, N - 1)
    touched.current = performance.now()
    gsap.to(st.current, { p: target, duration: instant || reduced.current ? 0 : 0.9, ease: 'power3.out', overwrite: true, onUpdate: paint, onComplete: paint })
  })
  const step = (n: number) => go(settle(st.current.p, N) + n)

  /** Measure the stage, choose the layout, size the base frame, and fit the copy block clear of the front frame. */
  const measure = useCallback(() => {
    const el = stage.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const W = r.width, H = r.height
    const vw = window.innerWidth
    const phone = vw < 640
    const desktop = vw >= 1180
    const opts: LayoutOpts = phone ? { xAnchor: 0.585, xScale: 0.95, hScale: 0.85 } : {}
    const base = frameBox(0, 0, W, H, opts)
    dims.current = { W, H, opts, baseW: base.w, baseH: base.h, phone }
    el.style.setProperty('--fx', `${base.x + base.w / 2}px`); el.style.setProperty('--fy', `${base.y + base.h}px`); el.style.setProperty('--fw', `${base.w * 0.9}px`)
    slots.current.forEach((s) => { if (s) { s.style.width = `${base.w}px`; s.style.height = `${base.h}px` } })
    const c = copy.current, t = h1.current
    if (c && t) {
      if (desktop) {
        // Keep the type clear of the front frame: shrink the H1 so its longest line fits the room left of the frame.
        const left = 56
        const room = Math.max(250, base.x - left - 20)
        c.style.width = `${Math.min(400, room)}px`
        const fs = Math.min(clamp(vw * 0.039, 40, 64), (Math.min(400, room) / 8.5))
        t.style.fontSize = `${Math.max(32, fs).toFixed(1)}px`
      } else { c.style.width = ''; t.style.fontSize = '' }
    }
    paint()
  }, [paint])

  useEffect(() => { // frame boxes must exist before first paint
    measure()
    const ro = new ResizeObserver(measure)
    if (stage.current) ro.observe(stage.current)
    window.addEventListener('resize', measure)
    void document.fonts?.ready.then(measure)
    return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
  }, [measure])

  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add({ reduce: REDUCED, fine: '(hover: hover) and (pointer: fine)' }, (ctx) => {
      const { reduce, fine } = ctx.conditions as { reduce: boolean; fine: boolean }
      reduced.current = reduce
      setIsReduced(reduce)
      const stageEl = stage.current!
      const cleanups: (() => void)[] = []
      paint()

      /* ── Drag / swipe (Observer) ── */
      let startP = 0, dragged = false
      const obs = Observer.create({
        target: stageEl, type: 'pointer,touch', dragMinimum: 6, tolerance: 6, preventDefault: false, allowClicks: true,
        onPress: () => { startP = st.current.p; dragged = false; gsap.killTweensOf(st.current); touched.current = performance.now() },
        onDrag: (self) => {
          dragged = true
          st.current.p = clamp(startP - (self.x! - self.startX!) / pullPerFrame(dims.current.W), -0.35, N - 0.65)
          paint()
        },
        onDragEnd: () => { if (dragged) go(settle(st.current.p, N)) },
      })
      cleanups.push(() => obs.kill())
      // A drag must not become a click on a link.
      const swallow = (e: Event) => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false } }
      stageEl.addEventListener('click', swallow, true)
      cleanups.push(() => stageEl.removeEventListener('click', swallow, true))

      /* ── Horizontal wheel / trackpad only: vertical scroll is never touched ── */
      let wheelTarget = st.current.p, wheelTimer = 0
      const onWheel = (e: WheelEvent) => {
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
        wheelTarget = clamp(wheelTarget + clamp(e.deltaX, -120, 120) / 420, -0.35, N - 0.65)
        touched.current = performance.now()
        gsap.to(st.current, { p: wheelTarget, duration: reduce ? 0 : 0.3, ease: 'power2.out', overwrite: true, onUpdate: paint })
        window.clearTimeout(wheelTimer)
        wheelTimer = window.setTimeout(() => { wheelTarget = settle(wheelTarget, N); go(wheelTarget) }, 150)
      }
      stageEl.addEventListener('wheel', onWheel, { passive: true })
      cleanups.push(() => { stageEl.removeEventListener('wheel', onWheel); window.clearTimeout(wheelTimer) })

      /* ── Cursor ring (fine pointers, motion allowed) ── */
      if (fine && !reduce && ring.current) {
        const rg = ring.current
        const xTo = gsap.quickTo(rg, 'x', { duration: 0.35, ease: 'power3' })
        const yTo = gsap.quickTo(rg, 'y', { duration: 0.35, ease: 'power3' })
        gsap.set(rg, { autoAlpha: 0, xPercent: -50, yPercent: -50 })
        const move = (e: PointerEvent) => {
          const r = stageEl.getBoundingClientRect()
          xTo(e.clientX - r.left); yTo(e.clientY - r.top)
          const over = (e.target as HTMLElement).closest('button, input, select')
          gsap.to(rg, { autoAlpha: over ? 0 : 1, scale: 1, duration: 0.25, overwrite: 'auto' })
        }
        const leave = () => gsap.to(rg, { autoAlpha: 0, duration: 0.25 })
        stageEl.addEventListener('pointermove', move)
        stageEl.addEventListener('pointerleave', leave)
        cleanups.push(() => { stageEl.removeEventListener('pointermove', move); stageEl.removeEventListener('pointerleave', leave) })
      }

      /* ── Autoplay: idle 10s, then one frame every 7s; pauses for hover, focus, hidden tab, off-screen ── */
      if (!reduce) {
        let hover = false, focus = false, inView = true, nextAt = performance.now() + IDLE_MS
        const eh = () => { hover = true }, lh = () => { hover = false }, fi = () => { focus = true }, fo = () => { focus = stageEl.contains(document.activeElement) }
        stageEl.addEventListener('pointerenter', eh); stageEl.addEventListener('pointerleave', lh)
        stageEl.addEventListener('focusin', fi); stageEl.addEventListener('focusout', () => setTimeout(fo, 0))
        const io = new IntersectionObserver(([e]) => { inView = !!e?.isIntersecting }, { threshold: 0.35 })
        io.observe(stageEl)
        const tick = window.setInterval(() => {
          const now = performance.now()
          if (now - touched.current < IDLE_MS) { nextAt = touched.current + IDLE_MS; return }
          if (!playingRef.current || hover || focus || document.hidden || !inView) { nextAt = now + STEP_MS; return }
          if (now >= nextAt) { nextAt = now + STEP_MS; const cur = settle(st.current.p, N); const nx = cur >= N - 1 ? 0 : cur + 1; gsap.to(st.current, { p: nx, duration: 0.9, ease: 'power3.out', overwrite: true, onUpdate: paint }) }
        }, 500)
        cleanups.push(() => { window.clearInterval(tick); io.disconnect(); stageEl.removeEventListener('pointerenter', eh); stageEl.removeEventListener('pointerleave', lh); stageEl.removeEventListener('focusin', fi) })
      }

      /* ── Entrance: once per session ── */
      let seen = false
      try { seen = sessionStorage.getItem('ft-intro') === '1' } catch { /* storage unavailable */ }
      const rootEl = root.current!
      if (!reduce && !seen) {
        try { sessionStorage.setItem('ft-intro', '1') } catch { /* ignore */ }
        const q = (s: string) => rootEl.querySelectorAll(s)
        const navEl = document.querySelector('[data-site-nav]')
        const frames = gsap.utils.toArray<HTMLElement>(q('.ft-frame')).sort((a, b) => Number(a.dataset.order) - Number(b.dataset.order))
        gsap.set([q('[data-ground]'), navEl, q('.ft-eyebrow'), q('.ft-sub'), q('.ft-actions > *'), q('.ft-counter'), q('[data-panel]'), frames], { autoAlpha: 0 })
        gsap.set(h1.current, { autoAlpha: 0 })
        const play = () => {
          const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
          tl.addLabel('ground', 0).to(q('[data-ground]'), { autoAlpha: 1, duration: 0.6 }, 'ground')
            .addLabel('nav', 0.1).fromTo(navEl, { y: -12 }, { y: 0, autoAlpha: 1, duration: 0.6 }, 'nav')
            .addLabel('eyebrow', 0.2).fromTo(q('.ft-eyebrow'), { y: 10 }, { y: 0, autoAlpha: 1, duration: 0.6 }, 'eyebrow')
            .addLabel('h1', 0.3)
            .addLabel('frames', 0.35).fromTo(frames, { autoAlpha: 0, y: 48, scale: 0.96 }, { autoAlpha: 1, y: 0, scale: 1, duration: 1.0, stagger: 0.08 }, 'frames')
            .addLabel('panel', 0.5).fromTo(q('[data-panel]'), { x: 40 }, { x: 0, autoAlpha: 1, duration: 0.9 }, 'panel')
            .addLabel('sub', 0.6).fromTo(q('.ft-sub'), { y: 12 }, { y: 0, autoAlpha: 1, duration: 0.7 }, 'sub')
            .addLabel('actions', 0.75).fromTo(q('.ft-actions > *'), { y: 12 }, { y: 0, autoAlpha: 1, duration: 0.6, stagger: 0.08 }, 'actions')
            .addLabel('counter', 0.9).to(q('.ft-counter'), { autoAlpha: 1, duration: 0.6 }, 'counter')
          SplitText.create(h1.current!, {
            type: 'lines', mask: 'lines', autoSplit: true, linesClass: 'ft-line',
            onSplit: (self) => { gsap.set(h1.current, { autoAlpha: 1 }); return gsap.fromTo(self.lines, { yPercent: 110 }, { yPercent: 0, duration: 0.9, stagger: 0.1, ease: 'power3.out', delay: 0.3 }) },
          })
        }
        // Reveal once the first three frames have decoded, or after 1.2s.
        const imgs = Array.from(rootEl.querySelectorAll<HTMLImageElement>('.ft-frame img')).slice(0, 3)
        let started = false
        const start = () => { if (started) return; started = true; play() }
        const t = window.setTimeout(start, 1200)
        void Promise.all(imgs.map((im) => im.decode().catch(() => undefined))).then(() => { window.clearTimeout(t); start() })
        cleanups.push(() => window.clearTimeout(t))
      }

      /* ── Counter titles ── */
      return () => cleanups.forEach((f) => f())
    })
    return () => mm.revert()
  }, { scope: root, dependencies: [] })

  // Roll the title window when the active moment changes.
  useEffect(() => {
    if (!titles.current) return
    gsap.to(titles.current, { y: -active * TITLE_H, duration: reduced.current ? 0 : 0.7, ease: 'power3.inOut', overwrite: true })
  }, [active])

  // Keyboard: arrows move the line when the stage has focus.
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1) }
  }
  const checkDates = () => {
    if (window.innerWidth < 1024) { setDock(true); return }
    const f = document.querySelector<HTMLElement>('#reserve-panel button[aria-expanded]')
    f?.focus()
    f?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
  const m = MOMENTS[active]!

  return (
    <section ref={root} aria-labelledby="hero-title" className="on-midnight relative">
      <div data-ground aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(60% 55% at 72% 62%, color-mix(in oklab, var(--accent) 18%, transparent), transparent 70%)' }} />
      <div className="relative mx-auto max-w-[1440px] px-5 pt-[72px] sm:px-8 lg:px-8">
        <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10 min-[1280px]:grid-cols-[minmax(0,1fr)_392px]">
          <div className="relative min-w-0">
            {/* Copy block */}
            <div ref={copy} className="relative z-[210] max-w-[400px] pt-8 md:max-w-[560px] min-[1180px]:absolute min-[1180px]:left-14 min-[1180px]:top-10 min-[1180px]:w-[400px] min-[1180px]:pt-0">
              <p className="ft-eyebrow text-xs font-semibold uppercase tracking-[0.22em] text-[#c9a06a]">Fairy Tail Resort &amp; Restaurant</p>
              <h1 id="hero-title" ref={h1} className="ft-h1 mt-4 font-serif text-[clamp(2.4rem,10vw,3.6rem)] font-normal leading-[1.0] tracking-[-0.01em] lg:text-[3.2rem] min-[1180px]:text-[clamp(2.5rem,3.9vw,4rem)]">
                <span className="block min-[1180px]:whitespace-nowrap">Escape the Ordinary,</span>
                <span className="block min-[1180px]:whitespace-nowrap">Embrace the Magic.</span>
              </h1>
              <p className="ft-sub mt-5 text-[17px] leading-[1.6] text-ivory/[0.72]">Stay with us, eat well, celebrate here or meet here. Check dates for a room, or tell us about your event.</p>
              <div className="ft-actions mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                <button type="button" onClick={checkDates} className={btn('primary', 'lg')}>Check dates</button>
                <Link to="/events" className="inline-flex min-h-11 items-center gap-2 text-[15px] underline decoration-champagne decoration-2 underline-offset-[6px] hover:text-champagne">Ask about an event <ArrowRight className="size-4" aria-hidden /></Link>
              </div>
            </div>
            {/* Readability scrim under the copy where the receding frames pass behind it */}
            <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 z-[205] hidden w-[58%] min-[1180px]:block" style={{ background: 'linear-gradient(90deg, rgb(16 26 36 / 0.82) 0%, rgb(16 26 36 / 0.66) 45%, transparent 100%)', maskImage: 'linear-gradient(180deg, #000 0%, #000 55%, transparent 80%)', WebkitMaskImage: 'linear-gradient(180deg, #000 0%, #000 55%, transparent 80%)' }} />

            {/* Stage */}
            <div
              ref={stage} role="group" aria-roledescription="carousel" aria-label="Moments at Fairy Tail" tabIndex={0} onKeyDown={onKey}
              className="relative -mt-2 touch-pan-y overflow-visible overscroll-x-contain outline-none focus-visible:ring-2 focus-visible:ring-champagne min-[1180px]:mt-0"
              style={{ height: 'var(--stage-h)', clipPath: 'inset(0 -36px 0 0)', cursor: 'grab' }}
            >
              <ul className="m-0 list-none p-0">
                {MOMENTS.map((mo, i) => (
                  <li key={mo.slug} ref={(el) => { slots.current[i] = el }} className="absolute left-0 top-0 origin-top-left will-change-transform" style={{ transformOrigin: '0 0' }}>
                    <div data-order={i} className="ft-frame group relative h-full w-full overflow-hidden bg-midnight-soft" style={{ borderRadius: 'calc(18px / var(--s, 1))', boxShadow: '0 24px 60px -24px rgb(0 0 0 / .55)', border: 'calc(1px / var(--s, 1)) solid rgb(255 255 255 / .14)' }}>
                      <a href={mo.to} data-ui aria-label={`${mo.label}, ${i + 1} of ${N}`} aria-current={i === active ? 'true' : undefined} tabIndex={0}
                        onClick={(e) => { e.preventDefault(); if (i === settle(st.current.p, N)) nav(mo.to); else go(i) }}
                        className="absolute inset-0 block outline-offset-[-3px]" draggable={false}>
                        <Media src={`photo:${mo.slug}`} alt={LOCAL_PHOTOS[mo.slug]?.alt ?? mo.label} priority={i < 2} sizes="(min-width:1024px) 520px, 80vw" className="transition-transform duration-[600ms] ease-out group-hover:scale-[1.04]" />
                        <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3" style={{ background: 'linear-gradient(0deg, rgb(16 26 36 / .78), transparent)' }} />
                        <span aria-hidden className="pointer-events-none absolute bottom-0 left-0 p-4 font-serif text-[26px] leading-none text-ivory-soft">{mo.label}</span>
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
              <div aria-hidden className="pointer-events-none absolute h-7 rounded-[50%] bg-black/45 blur-xl" style={{ left: 'var(--fx)', top: 'var(--fy)', width: 'var(--fw)', transform: 'translate(-50%, -45%)' }} />

              {/* Counter + controls */}
              <div className="ft-counter absolute bottom-3 left-2 z-[220] flex items-end gap-5 lg:bottom-6 lg:left-14">
                <div>
                  <p className="font-sans text-[15px] tabular-nums text-ivory/80" aria-live="polite"><span className="text-ivory-soft">{active + 1}</span> / {N}</p>
                  <div className="mt-1 overflow-hidden" style={{ height: TITLE_H }} aria-hidden>
                    <ul ref={titles} className="m-0 list-none p-0">{MOMENTS.map((mo) => <li key={mo.slug} className="font-serif text-[34px] leading-[46px] text-ivory-soft" style={{ height: TITLE_H }}>{mo.label}</li>)}</ul>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => step(-1)} disabled={active === 0} aria-label="Previous moment" className="grid size-11 place-items-center rounded-full border border-white/25 text-ivory-soft transition-colors hover:bg-white/10 disabled:opacity-35"><ArrowLeft className="size-[18px]" aria-hidden /></button>
                  <button type="button" onClick={() => step(1)} disabled={active === N - 1} aria-label="Next moment" className="grid size-11 place-items-center rounded-full border border-white/25 text-ivory-soft transition-colors hover:bg-white/10 disabled:opacity-35"><ArrowRight className="size-[18px]" aria-hidden /></button>
                  {!isReduced && (
                    <button type="button" aria-pressed={!playing} onClick={() => setPlaying((v) => !v)} aria-label={playing ? 'Pause slideshow' : 'Play slideshow'} className="grid size-11 place-items-center rounded-full border border-white/25 text-ivory-soft transition-colors hover:bg-white/10">
                      {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
                    </button>
                  )}
                </div>
              </div>
              <div ref={ring} aria-hidden className="pointer-events-none absolute left-0 top-0 z-[230] grid size-[44px] place-items-center rounded-full border border-ivory-soft/70 text-[10px] font-semibold uppercase tracking-widest text-ivory-soft invisible"><span>Drag</span></div>
            </div>
          </div>

          <div className="hidden items-center py-6 lg:flex">
            <div className="w-full"><ReservePanel action={{ label: m.action, to: m.to }} /></div>
          </div>
        </div>
      </div>

      {/* Phones and tablets: bottom dock opens the booking search in the modal. */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex h-[calc(72px+env(safe-area-inset-bottom))] items-center border-t border-white/10 bg-midnight/95 px-5 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <button type="button" onClick={() => setDock(true)} className={cn(btn('primary', 'lg'), 'w-full')}><CalendarDays className="size-4" aria-hidden />Check dates</button>
      </div>
      <Modal open={dock} onClose={() => setDock(false)} title="Plan your visit">
        <BookingSearch stacked />
        <div className="mt-5 grid gap-1 border-t border-line pt-4 text-sm">
          <Link to={m.to} className="flex h-12 items-center justify-between">{m.action}<ArrowRight className="size-4" aria-hidden /></Link>
          <Link to="/events" className="flex h-12 items-center justify-between">Plan a wedding or event<ArrowRight className="size-4" aria-hidden /></Link>
          <Link to="/dining" className="flex h-12 items-center justify-between">See the menus<ArrowRight className="size-4" aria-hidden /></Link>
        </div>
      </Modal>
    </section>
  )
}
