import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { gsap, Flip } from '@/lib/gsap'
import { Media } from '@/components/media/Media'
import type { LocalPhoto } from '@/data/localPhotos'

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Lightbox that opens and closes with Flip (thumbnail to full size). Plain fade under reduced motion.
 *  Escape closes, arrows move, Tab stays inside, focus returns to the thumbnail. */
export function FlipLightbox({ photos, index, onIndex, onClosed, thumb }: { photos: LocalPhoto[]; index: number | null; onIndex: (i: number) => void; onClosed: () => void; thumb: (slug: string) => HTMLElement | null }) {
  const veil = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDivElement>(null)
  const [closing, setClosing] = useState(false)
  const open = index != null
  const photo = index != null ? photos[index] : undefined
  const origin = useRef<HTMLElement | null>(null)
  const opened = useRef(false)

  // Open: snap the frame onto the thumbnail, then let it grow into place.
  useLayoutEffect(() => {
    if (!open || opened.current || !frame.current || !veil.current || !photo) return
    opened.current = true
    origin.current = document.activeElement as HTMLElement
    const t = thumb(photo.slug)
    if (reducedMotion() || !t) { gsap.fromTo([veil.current, frame.current], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 }); return }
    gsap.fromTo(veil.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, ease: 'power2.inOut' })
    Flip.fit(frame.current, t, { scale: true, duration: 0 })
    gsap.to(frame.current, { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.5, ease: 'power2.inOut' })
  }, [open, photo, thumb])

  const close = useCallback(() => {
    if (!frame.current || !veil.current || closing || !photo) return
    setClosing(true)
    const done = () => { opened.current = false; setClosing(false); onClosed(); origin.current?.focus() }
    const t = thumb(photo.slug)
    if (reducedMotion() || !t) { gsap.to([veil.current, frame.current], { autoAlpha: 0, duration: 0.2, onComplete: done }); return }
    gsap.to(veil.current, { autoAlpha: 0, duration: 0.5, ease: 'power2.inOut' })
    Flip.fit(frame.current, t, { scale: true, duration: 0.5, ease: 'power2.inOut', onComplete: done })
  }, [closing, onClosed, photo, thumb])

  const go = useCallback((d: number) => { if (index != null) onIndex((index + d + photos.length) % photos.length) }, [index, onIndex, photos.length])

  useEffect(() => {
    if (!open) return
    document.body.style.overflow = 'hidden'
    dialog.current?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'Tab' && dialog.current) {
        const f = Array.from(dialog.current.querySelectorAll<HTMLElement>('button')).filter((b) => !(b as HTMLButtonElement).disabled)
        if (!f.length) return
        const first = f[0]!, last = f.at(-1)!
        if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = '' }
  }, [open, close, go])

  if (!photo) return null
  const ratio = photo.width / photo.height
  return createPortal(
    <div ref={dialog} role="dialog" aria-modal="true" aria-label="Photo viewer" tabIndex={-1} className="fixed inset-0 z-[85] outline-none">
      <div ref={veil} className="absolute inset-0 bg-[#070d14]/95" onClick={close} />
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-5 py-4 text-sm text-ivory-soft">
        <span aria-live="polite">{(index ?? 0) + 1} / {photos.length}</span>
        <button type="button" onClick={close} aria-label="Close viewer" className="pointer-events-auto grid size-11 place-items-center rounded-full hover:bg-white/10"><X className="size-6" aria-hidden /></button>
      </div>
      <div className="pointer-events-none absolute inset-0 grid place-items-center px-4 pb-16 pt-16 sm:px-20">
        <div ref={frame} key={photo.slug} className="pointer-events-auto relative overflow-hidden rounded-[14px] shadow-2xl" style={{ aspectRatio: String(ratio), height: `min(100%, calc((100vw - 10rem) / ${ratio}))`, maxWidth: '100%' }}>
          <Media src={`photo:${photo.slug}`} alt={photo.alt} priority sizes="90vw" />
        </div>
      </div>
      <p className="pointer-events-none absolute inset-x-0 bottom-4 px-6 text-center text-sm text-ivory/75">{photo.alt}</p>
      {photos.length > 1 && (<>
        <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className="absolute left-2 top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-ivory-soft hover:bg-white/20 sm:left-5"><ChevronLeft className="size-6" aria-hidden /></button>
        <button type="button" onClick={() => go(1)} aria-label="Next photo" className="absolute right-2 top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-ivory-soft hover:bg-white/20 sm:right-5"><ChevronRight className="size-6" aria-hidden /></button>
      </>)}
    </div>,
    document.body,
  )
}
