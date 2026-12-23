import { Link } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/hooks/useTheme'

export function Logo({ className = '', to = '/', emblem }: { className?: string; to?: string; emblem?: boolean }) {
  return (
    <Link to={to} className={`group inline-flex items-center gap-2.5 ${className}`} aria-label="Fairy Tail — home">
      {emblem ? <img src="/brand/emblem-128.webp" width={40} height={40} alt="" className="size-10 object-contain" /> : <svg viewBox="0 0 64 64" className="size-8 text-champagne transition-transform duration-700 group-hover:rotate-[20deg]" aria-hidden><path d="M32 4c2.4 17 7 26 28 29-21 3-26 12-28 27-2-15-7-24-28-27C25 30 29.6 21 32 4z" fill="currentColor" /></svg>}
      <span className="whitespace-nowrap font-serif text-2xl leading-none tracking-wide">Fairy <span className="italic">Tail</span></span>
    </Link>
  )
}
export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggle } = useTheme()
  const dark = theme === 'dark'
  return (
    <button onClick={toggle} aria-pressed={dark} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} className={`grid size-10 place-items-center rounded-full transition-colors hover:bg-current/10 ${className}`}>
      {dark ? <Sun className="size-[18px]" aria-hidden /> : <Moon className="size-[18px]" aria-hidden />}
    </button>
  )
}
