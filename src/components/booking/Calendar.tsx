import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays, today as todayIso } from '@shared/dates.ts'
import { cn } from '@/lib/cn'

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const monthLabel = (y: number, m: number) => new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m, 1)))
const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10)

export interface CalendarProps {
  start: string | null
  end: string | null
  onChange: (start: string | null, end: string | null) => void
  /** free units per night (undefined => unknown/unrestricted). 0 means the night is sold out. */
  availability?: Record<string, number>
  minDate?: string
  months?: number
  /** single-date mode (experiences): only `start` is used */
  single?: boolean
  /** show per-night availability hints */
  showHints?: boolean
  onMonthChange?: (firstOfMonth: string, lastExclusive: string) => void
}

export function DateRangeCalendar({ start, end, onChange, availability, minDate = todayIso(), months = 2, single, showHints, onMonthChange }: CalendarProps) {
  const seed = start ?? minDate
  const [view, setView] = useState({ y: Number(seed.slice(0, 4)), m: Number(seed.slice(5, 7)) - 1 })
  const [hover, setHover] = useState<string | null>(null)
  const shift = (n: number) => {
    const d = new Date(Date.UTC(view.y, view.m + n, 1))
    const next = { y: d.getUTCFullYear(), m: d.getUTCMonth() }
    setView(next)
    onMonthChange?.(iso(next.y, next.m, 1), iso(next.y, next.m + months, 1))
  }
  const soldOut = (d: string) => availability != null && availability[d] === 0
  const pick = (d: string) => {
    if (single) return onChange(d, null)
    if (!start || (start && end)) return onChange(d, null)
    if (d <= start) return onChange(d, null)
    // a range is invalid if any night in [start, d) is sold out
    for (let x = start; x < d; x = addDays(x, 1)) if (soldOut(x)) return onChange(d, null)
    onChange(start, d)
  }
  const grids = useMemo(() => Array.from({ length: months }, (_, i) => {
    const d = new Date(Date.UTC(view.y, view.m + i, 1))
    const y = d.getUTCFullYear(), m = d.getUTCMonth()
    const lead = (d.getUTCDay() + 6) % 7
    const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
    return { y, m, cells: [...Array(lead).fill(null), ...Array.from({ length: days }, (_, k) => iso(y, m, k + 1))] as (string | null)[] }
  }), [view, months])
  const rangeEnd = end ?? (start && hover && hover > start ? hover : null)
  const canPrev = iso(view.y, view.m, 1) > minDate.slice(0, 8) + '01'
  return (
    <div className="flex flex-col gap-6 sm:flex-row" role="group" aria-label={single ? 'Choose a date' : 'Choose check-in and check-out dates'}>
      {grids.map((g, gi) => (
        <div key={`${g.y}-${g.m}`} className="w-full min-w-[260px] sm:w-[280px]">
          <div className="mb-3 flex items-center justify-between">
            {gi === 0 ? <button type="button" onClick={() => shift(-1)} disabled={!canPrev} aria-label="Previous month" className="grid size-9 place-items-center rounded-full hover:bg-foreground/8 disabled:opacity-30"><ChevronLeft className="size-4" aria-hidden /></button> : <span className="size-9" />}
            <p className="font-serif text-xl" aria-live="polite">{monthLabel(g.y, g.m)}</p>
            {gi === grids.length - 1 ? <button type="button" onClick={() => shift(1)} aria-label="Next month" className="grid size-9 place-items-center rounded-full hover:bg-foreground/8"><ChevronRight className="size-4" aria-hidden /></button> : <span className="size-9" />}
          </div>
          <div className="grid grid-cols-7 text-center text-[11px] font-medium uppercase tracking-wider text-muted">{DOW.map((d) => <span key={d} className="py-1">{d}</span>)}</div>
          <div className="grid grid-cols-7 gap-y-0.5">
            {g.cells.map((d, i) => {
              if (!d) return <span key={i} />
              const past = d < minDate
              const full = soldOut(d)
              const disabled = past || (full && (single || !start || !!end || true) && full && !(start && !end && d > start))
              const isStart = d === start, isEnd = d === end
              const inRange = !!start && !!rangeEnd && d > start && d < rangeEnd
              const free = availability?.[d]
              return (
                <button key={d} type="button" disabled={past || (full && !(start && !end && d > start))}
                  onClick={() => pick(d)} onMouseEnter={() => setHover(d)} onFocus={() => setHover(d)}
                  aria-label={`${new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}${full ? ', unavailable' : ''}${isStart ? ', selected check-in' : ''}${isEnd ? ', selected check-out' : ''}`}
                  aria-pressed={isStart || isEnd}
                  className={cn('relative grid h-11 place-items-center text-sm transition-colors', past && 'text-muted/40', !past && !isStart && !isEnd && 'hover:bg-champagne/25',
                    full && 'text-muted/50 line-through', inRange && 'bg-champagne/20', (isStart || isEnd) && 'rounded-full bg-midnight font-semibold text-ivory-soft dark:bg-champagne dark:text-midnight',
                    isStart && end && 'rounded-r-none', isEnd && 'rounded-l-none')}>
                  {Number(d.slice(8))}
                  {showHints && !past && !full && free != null && free <= 2 && <span className="absolute bottom-0.5 size-1 rounded-full bg-warning" aria-hidden />}
                </button>
              )
              void disabled
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
