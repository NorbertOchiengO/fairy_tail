import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { DateRangeField } from '@/components/booking/DateRangeField'
import { GuestPicker, type Guests } from '@/components/booking/GuestPicker'
import { Button } from '@/components/ui/Button'
import { addDays } from '@shared/dates.ts'
import { cn } from '@/lib/cn'

type Tab = 'stay' | 'experience' | 'package'
const TABS: { id: Tab; label: string; path: string }[] = [
  { id: 'stay', label: 'Stay', path: '/accommodation' },
  { id: 'experience', label: 'Experiences', path: '/experiences' },
  { id: 'package', label: 'Packages', path: '/packages' },
]

/** Integrated discovery search. Each tab navigates to the matching catalogue with the criteria carried in the URL. */
export function BookingSearch({ className, stacked }: { className?: string; stacked?: boolean }) {
  const nav = useNavigate()
  const [tab, setTab] = useState<Tab>('stay')
  const [start, setStart] = useState<string | null>(null)
  const [end, setEnd] = useState<string | null>(null)
  const [guests, setGuests] = useState<Required<Guests>>({ adults: 2, children: 0, rooms: 1 })
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const p = new URLSearchParams({ adults: String(guests.adults), children: String(guests.children) })
    if (tab === 'stay') {
      p.set('rooms', String(guests.rooms))
      if (start && end) { p.set('checkIn', start); p.set('checkOut', end) }
    } else if (start) {
      p.set('date', start)
      if (tab === 'package') p.set('to', addDays(start, 60))
    }
    nav(`${TABS.find((t) => t.id === tab)!.path}?${p}`)
  }
  return (
    <form onSubmit={submit} aria-label="Search stays, experiences and packages" className={cn('on-midnight w-full rounded-2xl border border-white/10 p-3 sm:p-4', className)}>
      <div role="tablist" aria-label="Booking category" className="mb-3 flex gap-1 px-1">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} id={`bs-tab-${t.id}`} onClick={() => setTab(t.id)}
            className={cn(cn('inline-flex min-h-11 items-center rounded-full text-sm font-medium transition-colors', stacked ? 'px-3' : 'px-4'), tab === t.id ? 'bg-champagne text-midnight' : 'text-ivory/75 hover:bg-white/10')}>{t.label}</button>
        ))}
      </div>
      <div role="tabpanel" aria-labelledby={`bs-tab-${tab}`} className={cn('grid gap-2', !stacked && 'md:grid-cols-[1.4fr_1.2fr_auto]')}>
        <DateRangeField dark align={stacked ? 'right' : 'left'} label={tab === 'stay' ? 'Check-in → check-out' : tab === 'experience' ? 'Date' : 'Travel from'} single={tab !== 'stay'} start={start} end={end} onChange={(s, e) => { setStart(s); setEnd(e) }} />
        <GuestPicker dark align={stacked ? 'right' : 'left'} label={tab === 'experience' ? 'Participants' : tab === 'package' ? 'Travellers' : 'Guests'} showRooms={tab === 'stay'} value={guests} onChange={(g) => setGuests({ ...guests, ...g, rooms: g.rooms ?? guests.rooms })} />
        <Button type="submit" size="lg" className={cn('h-14 w-full', !stacked && 'md:w-auto')} icon={<Search className="size-4" aria-hidden />}>Search</Button>
      </div>
    </form>
  )
}
