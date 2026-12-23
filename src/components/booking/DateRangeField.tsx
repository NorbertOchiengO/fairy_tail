import { CalendarDays } from 'lucide-react'
import { Popover } from '@/components/ui/Popover'
import { DateRangeCalendar, type CalendarProps } from './Calendar'
import { fmtDate } from '@/lib/format'
import { cn } from '@/lib/cn'

export function DateRangeField({ label = 'Dates', single, dark, className, align, ...cal }: CalendarProps & { label?: string; dark?: boolean; className?: string; align?: 'left' | 'right' }) {
  const text = cal.start ? (single || !cal.end ? fmtDate(cal.start, { day: 'numeric', month: 'short' }) + (single ? '' : ' → …') : `${fmtDate(cal.start, { day: 'numeric', month: 'short' })} → ${fmtDate(cal.end, { day: 'numeric', month: 'short' })}`) : single ? 'Choose a date' : 'Add dates'
  return (
    <Popover align={align} className="w-[min(94vw,620px)]" trigger={({ toggle, open, id, ref }) => (
      <button ref={ref} type="button" onClick={toggle} aria-expanded={open} aria-controls={id} className={cn('flex h-14 w-full items-center gap-3 rounded-lg border px-4 text-left transition-colors', dark ? 'border-white/20 bg-white/5 hover:border-white/50' : 'border-line bg-surface hover:border-foreground/30', className)}>
        <CalendarDays className="size-4 shrink-0 text-accent" aria-hidden />
        <span className="min-w-0"><span className="block text-[11px] font-semibold uppercase tracking-widest text-muted">{label}</span><span className="block truncate text-sm">{text}</span></span>
      </button>)}>
      {(close) => (
        <DateRangeCalendar single={single} {...cal} months={typeof window !== 'undefined' && window.innerWidth < 640 ? 1 : 2}
          onChange={(s, e) => { cal.onChange(s, e); if (single ? !!s : !!e) close() }} />)}
    </Popover>
  )
}
