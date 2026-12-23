import { useCallback, useMemo, useRef, useState } from 'react'
import { Container } from '@/components/ui/Layout'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState } from '@/components/ui/Feedback'
import { Media } from '@/components/media/Media'
import { FlipLightbox } from '@/components/catalogue/FlipLightbox'
import { photoList, type PhotoCategory } from '@/data/localPhotos'
import { useSeo } from '@/hooks/useSeo'
import { cn } from '@/lib/cn'

const LABEL: Record<PhotoCategory, string> = { dining: 'Dining', weddings: 'Weddings', events: 'Events', family: 'Family' }
const ORDER: PhotoCategory[] = ['dining', 'weddings', 'events', 'family']

export default function GalleryPage() {
  useSeo({ title: 'Gallery', description: 'Photographs of food, weddings, events and family occasions.' })
  const cats = ORDER.filter((c) => photoList.some((p) => p.category === c))
  const [cat, setCat] = useState<'all' | PhotoCategory>('all')
  const [idx, setIdx] = useState<number | null>(null)
  const thumbs = useRef(new Map<string, HTMLElement>())
  const shown = useMemo(() => photoList.filter((p) => cat === 'all' || p.category === cat), [cat])
  const thumb = useCallback((slug: string) => thumbs.current.get(slug) ?? null, [])
  return (
    <>
      <PageHeader eyebrow="Gallery" title="Moods and moments." intro="Food, weddings, events and family days." />
      <Container className="py-12">
        <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Gallery category">
          {(['all', ...cats] as const).map((c) => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={cn('min-h-11 rounded-full border px-5 text-sm font-medium transition-colors', cat === c ? 'border-midnight bg-midnight text-ivory-soft dark:border-ivory dark:bg-ivory dark:text-midnight' : 'border-line text-muted hover:border-foreground hover:text-foreground')}>{c === 'all' ? 'All' : LABEL[c]}</button>
          ))}
        </div>
        {!shown.length ? <EmptyState title="No photos in this category yet" /> : (
          <ul className="columns-2 gap-3 sm:gap-4 md:columns-3 lg:columns-4">
            {shown.map((p, i) => (
              <li key={p.slug} className="mb-3 break-inside-avoid sm:mb-4">
                <button type="button" onClick={() => setIdx(i)} aria-label={`Open photo: ${p.alt}`} className="group block w-full overflow-hidden rounded-[14px] text-left">
                  <div ref={(el) => { if (el) thumbs.current.set(p.slug, el); else thumbs.current.delete(p.slug) }} className="relative w-full overflow-hidden rounded-[14px]" style={{ aspectRatio: `${p.width} / ${p.height}` }}>
                    <Media src={`photo:${p.slug}`} alt="" sizes="(min-width:1024px) 25vw, (min-width:768px) 33vw, 50vw" className="transition-transform duration-[600ms] ease-out group-hover:scale-[1.04]" />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
        <FlipLightbox photos={shown} index={idx} onIndex={setIdx} onClosed={() => setIdx(null)} thumb={thumb} />
      </Container>
    </>
  )
}
