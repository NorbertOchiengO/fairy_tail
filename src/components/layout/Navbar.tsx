import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, User } from 'lucide-react'
import { Logo, ThemeToggle } from './Brand'
import { btn } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useAuth } from '@/app/AuthProvider'
import { cn } from '@/lib/cn'

export const NAV = [
  { to: '/accommodation', label: 'Stay' }, { to: '/dining', label: 'Dining' }, { to: '/events', label: 'Weddings & Events' },
  { to: '/experiences', label: 'Experiences' }, { to: '/packages', label: 'Packages' }, { to: '/gallery', label: 'Gallery' }, { to: '/about', label: 'About' }, { to: '/contact', label: 'Contact' },
]

export function Navbar() {
  const { pathname } = useLocation()
  const { user } = useAuth()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const overHero = pathname === '/' && !scrolled
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24)
    on(); window.addEventListener('scroll', on, { passive: true }); return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => setOpen(false), [pathname])
  const link = ({ isActive }: { isActive: boolean }) => cn('relative py-2 text-base transition-colors after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-champagne after:transition-transform hover:after:scale-x-100', isActive && 'after:scale-x-100')
  return (
    <header data-site-nav className={cn('fixed inset-x-0 top-0 z-50 text-ivory-soft transition-[background,border-color] duration-500', overHero ? 'border-b border-transparent bg-transparent' : 'border-b border-white/10 bg-midnight')}>
      <nav aria-label="Primary" className="mx-auto flex h-[72px] max-w-[1360px] items-center justify-between gap-6 px-5 sm:px-8 xl:px-8">
        <Logo emblem />
        <ul className="hidden items-center gap-5 xl:flex">{NAV.map((n) => <li key={n.to}><NavLink to={n.to} className={link}>{n.label}</NavLink></li>)}</ul>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle className="hidden min-[1400px]:grid" />
          <Link to={user ? '/account' : '/login'} aria-label={user ? 'My account' : 'Sign in'} className="grid size-10 place-items-center rounded-full hover:bg-current/10"><User className="size-[18px]" aria-hidden /></Link>
          <Link to="/booking" className={btn('primary', 'sm', 'hidden sm:inline-flex')}>Book now</Link>
          <button onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} className="grid size-10 place-items-center rounded-full hover:bg-current/10 xl:hidden"><Menu className="size-5" aria-hidden /></button>
        </div>
      </nav>
      <Modal open={open} onClose={() => setOpen(false)} title="Menu" side="right">
        <div className="flex h-full flex-col px-7 pb-8 pt-20">
          <ul className="flex flex-col">{[{ to: '/', label: 'Home' }, ...NAV].map((n) => (
            <li key={n.to} className="border-b border-line"><NavLink to={n.to} end={n.to === '/'} className={({ isActive }) => cn('block py-3.5 font-serif text-3xl', isActive && 'text-accent')}>{n.label}</NavLink></li>))}
          </ul>
          <div className="mt-auto flex flex-col gap-3 pt-8">
            <Link to="/booking" className={btn('primary', 'lg')}>Book now</Link>
            <Link to={user ? '/account' : '/login'} className={btn('outline', 'lg')}>{user ? 'My account' : 'Sign in'}</Link>
            <div className="flex items-center justify-between text-sm text-muted"><span>Appearance</span><ThemeToggle /></div>
          </div>
        </div>
      </Modal>
    </header>
  )
}
