import { useCallback, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Media } from '@/components/media/Media'

export interface LightboxImage { storage_path: string; alt: string; caption?: string | null }

export function Lightbox({ images, index, onClose, onIndex }: { images: LightboxImage[]; index: number | null; onClose: () => void; onIndex: (i: number) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const open = index != null
  const go = useCallback((d: number) => onIndex(((index ?? 0) + d + images.length) % images.length), [index, images.length, onIndex])
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; prev?.focus() }
  }, [open, onClose, go])
  if (index == null) return null
  const img = images[index]
  return createPortal(
    <div ref={ref} role="dialog" aria-modal="true" aria-label="Image viewer" tabIndex={-1} className="fixed inset-0 z-[85] flex flex-col bg-[#070d14]/95 text-ivory-soft outline-none">
      <div className="flex items-center justify-between px-5 py-4 text-sm">
        <span aria-live="polite">{index + 1} / {images.length}</span>
        <button onClick={onClose} aria-label="Close viewer" className="grid size-11 place-items-center rounded-full hover:bg-white/10"><X className="size-6" aria-hidden /></button>
      </div>
      <div className="relative flex-1 px-4 pb-4 sm:px-16">
        <div className="relative mx-auto h-full max-w-[1400px] overflow-hidden rounded-lg"><Media key={img.storage_path} src={img.storage_path} alt={img.alt} className="!object-contain" priority /></div>
        {images.length > 1 && (
          <>
            <button onClick={() => go(-1)} aria-label="Previous image" className="absolute left-2 top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20 sm:left-5"><ChevronLeft className="size-6" aria-hidden /></button>
            <button onClick={() => go(1)} aria-label="Next image" className="absolute right-2 top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20 sm:right-5"><ChevronRight className="size-6" aria-hidden /></button>
          </>
        )}
      </div>
      {(img.caption || img.alt) && <p className="px-6 pb-6 text-center text-sm text-ivory/75">{img.caption ?? img.alt}</p>}
    </div>,
    document.body,
  )
}
