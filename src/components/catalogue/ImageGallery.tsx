import { useState } from 'react'
import { Expand } from 'lucide-react'
import { Media } from '@/components/media/Media'
import { Lightbox, type LightboxImage } from './Lightbox'

/** Fill the 2-row grid whatever the photo count, so there are never empty cells. */
const span = (n: number, i: number) => (n === 1 ? 'sm:col-span-2 sm:row-span-2' : n === 2 ? 'sm:col-span-2' : n === 3 && i === 2 ? 'sm:col-span-2' : '')

export function ImageGallery({ images, name }: { images: LightboxImage[]; name: string }) {
  const [open, setOpen] = useState<number | null>(null)
  const [first, ...rest] = images
  if (!first) return null
  return (
    <>
      <div className="grid gap-2 sm:grid-cols-4 sm:grid-rows-2 lg:h-[520px]">
        <button onClick={() => setOpen(0)} aria-label={`Open photo gallery for ${name}`} className="group relative aspect-[4/3] overflow-hidden sm:col-span-2 sm:row-span-2 sm:aspect-auto">
          <Media src={first.storage_path} alt={first.alt} priority className="transition-transform duration-1000 group-hover:scale-105" />
        </button>
        {rest.slice(0, 4).map((im, i) => (
          <button key={im.storage_path + i} onClick={() => setOpen(i + 1)} aria-label={`View photo ${i + 2}`} className={`group relative hidden overflow-hidden sm:block ${span(rest.slice(0, 4).length, i)}`}>
            <Media src={im.storage_path} alt={im.alt} className="transition-transform duration-1000 group-hover:scale-105" />
            {i === 3 && images.length > 5 && <span className="absolute inset-0 grid place-items-center bg-midnight/55 text-sm font-medium text-ivory-soft"><Expand className="mr-2 size-4" aria-hidden />+{images.length - 5}</span>}
          </button>
        ))}
      </div>
      <Lightbox images={images} index={open} onClose={() => setOpen(null)} onIndex={setOpen} />
    </>
  )
}
