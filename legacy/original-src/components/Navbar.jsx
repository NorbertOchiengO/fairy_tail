import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Menu, X, Moon, Sun } from 'lucide-react'
import { SITE } from '../config/site'
import { Mark, Btn } from './ui'

export default function Navbar({ dark, toggle }) {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40)
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : '' }, [open])

  return (
    <>
      <motion.header initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 1, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="fixed inset-x-0 top-0 z-50 px-4 pt-4 sm:px-6">
        <nav className={`mx-auto flex max-w-6xl items-center justify-between rounded-full border py-2.5 pl-5 pr-3 backdrop-blur-xl transition-all duration-500 ${
          scrolled ? 'border-border bg-background/75 text-foreground shadow-lg' : 'border-white/20 bg-white/5 text-white'}`}>
          <a href="#home" className="flex items-center gap-2.5 font-serif text-xl uppercase tracking-[.14em]">
            <Mark className="size-5 text-gold-light" />{SITE.name}
          </a>
          <ul className="hidden items-center gap-7 text-sm lg:flex">
            {SITE.nav.map(([l, h]) => (
              <li key={h}><a href={h} className="opacity-80 transition hover:text-gold-light hover:opacity-100">{l}</a></li>
            ))}
          </ul>
          <div className="flex items-center gap-2">
            <button onClick={toggle} aria-label="Toggle theme"
              className="grid size-9 place-items-center rounded-full border border-current/40 opacity-80 hover:opacity-100">
              {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <Btn href="#enquire" className="!px-5 !py-2.5">Book Now</Btn>
            <button className="grid size-9 place-items-center lg:hidden" onClick={() => setOpen(true)} aria-label="Menu"><Menu className="size-5" /></button>
          </div>
        </nav>
      </motion.header>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-6 bg-ink/95 text-white">
            <button className="absolute right-6 top-6" onClick={() => setOpen(false)} aria-label="Close"><X /></button>
            {SITE.nav.map(([l, h]) => (
              <a key={h} href={h} onClick={() => setOpen(false)} className="font-serif text-4xl hover:text-gold-light">{l}</a>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
