import { useState } from 'react'
import { SceneArt } from './scenes'
import { publicMediaUrl } from '@/lib/storage'
import { cn } from '@/lib/cn'
import { pickPhoto, unsplashUrl } from '@/data/photos'
import { LOCAL_PHOTOS } from '@/data/localPhotos'

export interface MediaProps {
  /** 'photo:<slug>' (local, optimised) | 'demo:<scene>#<seed>' (themed Unsplash photo) | 'unsplash:photo-…' | absolute URL | data: URL | Supabase Storage path */
  src: string | null | undefined
  alt: string
  className?: string
  /** Eager-load (LCP images). Default lazy. */
  priority?: boolean
  sizes?: string
  drift?: boolean
  seed?: number
}

const WIDTHS = [480, 800, 1200, 1600]

// React 18 only knows the lowercase attribute; it is what browsers read.
const hiPriAttr = { fetchpriority: 'high' } as Record<string, string>

export function Media({ src, alt, className, priority, sizes = '100vw', drift, seed }: MediaProps) {
  const [failed, setFailed] = useState(false)
  const hiPri = priority ? hiPriAttr : {}
  const local = src?.startsWith('photo:') ? LOCAL_PHOTOS[src.slice(6)] : undefined
  if (local) {
    if (failed) return <div role="img" aria-label={alt} className={cn('block h-full w-full bg-gradient-to-br from-midnight to-forest', className)} />
    const srcSet = local.widths.map((w) => `/photos/${local.slug}-${w}.webp ${w}w`).join(', ')
    return <img src={`/photos/${local.slug}-${local.widths.at(-1)}.webp`} srcSet={srcSet} sizes={sizes} width={local.width} height={local.height} alt={alt || ''} loading={priority ? 'eager' : 'lazy'} {...hiPri} decoding="async" onError={() => setFailed(true)}
      style={{ objectPosition: local.focal, backgroundImage: `url(${local.blur})`, backgroundSize: 'cover' }} className={cn('block h-full w-full object-cover', className)} />
  }
  let value = src || 'demo:valley-dawn'
  // 'demo:<scene>#<seed>' is a themed slot: resolve it to a real Unsplash photo (seed picks which one).
  if (value.startsWith('demo:') && !failed) {
    const [scene, s] = value.slice(5).split('#')
    const id = pickPhoto(scene!, s ? Number(s) : 0)
    if (id) value = `unsplash:${id}`
  }
  if (value.startsWith('unsplash:') && !failed) {
    const id = value.slice(9)
    return <img src={unsplashUrl(id, 1200)} srcSet={WIDTHS.map((w) => `${unsplashUrl(id, w)} ${w}w`).join(', ')} sizes={sizes} alt={alt} loading={priority ? 'eager' : 'lazy'} {...hiPri} decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} className={cn('block h-full w-full object-cover', className)} />
  }
  if (value.startsWith('demo:') || value.startsWith('unsplash:') || failed) {
    // Fallback only: generated illustration, shown if a photo cannot load.
    const [scene, s] = (failed ? (src?.startsWith('demo:') ? src.slice(5) : 'valley-dawn#1') : value.slice(5)).split('#')
    return <SceneArt name={scene} label={alt} className={cn('block h-full w-full object-cover', className)} drift={drift} seed={seed ?? (s ? Number(s) * 7919 : undefined)} />
  }
  const isRemote = /^(https?:|data:|blob:|\/)/.test(value)
  const base = isRemote ? value : publicMediaUrl(value)
  const srcSet = !isRemote ? WIDTHS.map((w) => `${publicMediaUrl(value, w)} ${w}w`).join(', ') : undefined
  return (
    <img
      src={base}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      {...hiPri}
      decoding="async"
      onError={() => setFailed(true)}
      className={cn('block h-full w-full object-cover', className)}
    />
  )
}
