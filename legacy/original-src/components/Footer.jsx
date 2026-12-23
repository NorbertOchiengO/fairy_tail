import { SITE } from '../config/site'
import { Mark } from './ui'
export default function Footer() {
  return (
    <footer className="bg-ink px-6 pb-10 pt-16 text-center text-[#cfd6ee]">
      <a href="#home" className="inline-flex items-center gap-3 font-serif text-3xl uppercase tracking-[.14em] text-white">
        <Mark className="size-7 text-gold-light" />{SITE.name} {SITE.suffix}
      </a>
      <p className="mt-3 font-serif text-2xl italic">{SITE.tagline}</p>
      <p className="mt-2 text-sm text-[#8f99c4]">{SITE.location}</p>
      <Mark className="mx-auto mt-8 w-24 text-gold opacity-30" />
      <p className="mx-auto mt-8 max-w-md text-xs opacity-60">Fictional concept website prepared by Levis Tech Solutions. All names, contacts and copy are placeholders; images are stock.</p>
    </footer>
  )
}
