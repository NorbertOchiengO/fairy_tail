import { createElement, useRef, type ReactNode } from 'react'
import { gsap, useGSAP, ScrollTrigger, REDUCED } from '@/lib/gsap'

/** Scroll reveal on GSAP. Same props as before. Hidden until it enters, shown at once under reduced motion. */
export function Reveal({ children, delay = 0, y = 28, className, as = 'div' }: { children: ReactNode; delay?: number; y?: number; className?: string; as?: 'div' | 'li' | 'section' | 'article' }) {
  const ref = useRef<HTMLElement>(null)
  useGSAP(() => {
    const el = ref.current
    if (!el) return
    const mm = gsap.matchMedia()
    mm.add({ reduce: REDUCED }, (ctx) => {
      if ((ctx.conditions as { reduce: boolean }).reduce) { gsap.set(el, { autoAlpha: 1, y: 0 }); return }
      gsap.set(el, { autoAlpha: 0, y })
      ScrollTrigger.batch(el, {
        start: 'top 85%', once: true,
        onEnter: (els) => gsap.fromTo(els, { autoAlpha: 0, y }, { autoAlpha: 1, y: 0, duration: 0.8, delay, ease: 'power3.out', stagger: 0.1, overwrite: true, clearProps: 'transform' }),
      })
    })
    return () => mm.revert()
  }, { scope: ref, dependencies: [delay, y] })
  return createElement(as, { ref, className, 'data-reveal': '' }, children)
}
