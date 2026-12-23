import { useEffect } from 'react'
import { env } from '@/lib/env'

interface Seo { title: string; description?: string; image?: string; noindex?: boolean; jsonLd?: Record<string, unknown> }
function meta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el) }
  el.setAttribute('content', content)
}
/** Per-page title, description, canonical, Open Graph, robots and optional JSON-LD. */
export function useSeo({ title, description, image, noindex, jsonLd }: Seo) {
  useEffect(() => {
    const full = title.includes('Fairy Tail') ? title : `${title} · Fairy Tail`
    document.title = full
    const desc = description ?? 'Fairy Tail — a resort and travel brand: lodges, curated packages, adventures, dining and celebrations.'
    meta('name', 'description', desc)
    meta('property', 'og:title', full); meta('property', 'og:description', desc); meta('property', 'og:type', 'website')
    meta('name', 'twitter:card', 'summary_large_image')
    if (image && !image.startsWith('demo:')) meta('property', 'og:image', image)
    meta('name', 'robots', noindex ? 'noindex,nofollow' : 'index,follow')
    const base = env.siteUrl || window.location.origin
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link) }
    link.href = `${base}${window.location.pathname}`
    meta('property', 'og:url', link.href)
    let script = document.head.querySelector<HTMLScriptElement>('script[data-ft-jsonld]')
    if (jsonLd) {
      if (!script) { script = document.createElement('script'); script.type = 'application/ld+json'; script.setAttribute('data-ft-jsonld', ''); document.head.appendChild(script) }
      script.textContent = JSON.stringify(jsonLd)
    } else script?.remove()
  }, [title, description, image, noindex, jsonLd])
}
