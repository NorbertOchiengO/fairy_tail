import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { BookingSearch } from './BookingSearch'
import { btn } from '@/components/ui/Button'

export interface PanelAction { label: string; to: string }

/** Right-hand booking panel: the real BookingSearch, plus the action for the moment in front. */
export function ReservePanel({ action }: { action: PanelAction }) {
  // Cross-fade the context button label (250ms) when the moment changes.
  const [shown, setShown] = useState(action)
  const [fading, setFading] = useState(false)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    setFading(true)
    const t = window.setTimeout(() => { setShown(action); setFading(false) }, 125)
    return () => window.clearTimeout(t)
  }, [action])
  return (
    <aside id="reserve-panel" aria-label="Plan your visit" data-panel className="rounded-[22px] bg-surface p-6 text-midnight shadow-[0_24px_60px_-24px_rgb(0_0_0/0.55)]">
      <h2 className="font-serif text-[30px] leading-none text-midnight">Plan your visit</h2>
      <div className="mt-4"><BookingSearch stacked className="!p-2.5" /></div>
      <hr className="my-4 border-0 border-t border-midnight/15" />
      <Link to={shown.to} className={btn('dark', 'lg', 'w-full justify-between !bg-midnight !text-ivory-soft transition-opacity duration-[125ms] ' + (fading ? 'opacity-0' : 'opacity-100'))}>
        <span>{shown.label}</span><ArrowRight className="size-4" aria-hidden />
      </Link>
      <ul className="mt-2">
        {[['Plan a wedding or event', '/events'], ['See the menus', '/dining'], ['Ask us a question', '/contact']].map(([l, to]) => (
          <li key={to + l}><Link to={to!} className="flex h-12 items-center justify-between border-b border-midnight/10 text-[15px] text-midnight hover:text-[#80592A]"><span>{l}</span><ArrowRight className="size-4 opacity-60" aria-hidden /></Link></li>
        ))}
      </ul>
    </aside>
  )
}
