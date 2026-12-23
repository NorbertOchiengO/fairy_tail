import { Minus, Plus, Users } from 'lucide-react'
import { Popover } from '@/components/ui/Popover'
import { Button } from '@/components/ui/Button'
import { plural } from '@/lib/format'
import { cn } from '@/lib/cn'

export interface Guests { adults: number; children: number; rooms?: number }
function Stepper({ label, hint, value, min, max, onChange }: { label: string; hint?: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-6 py-3">
      <div><p className="text-sm font-medium">{label}</p>{hint && <p className="text-xs text-muted">{hint}</p>}</div>
      <div className="flex items-center gap-3">
        <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)} className="grid size-9 place-items-center rounded-full border border-line hover:border-foreground disabled:opacity-30"><Minus className="size-4" aria-hidden /></button>
        <span className="w-6 text-center tabular-nums" aria-live="polite">{value}</span>
        <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(value + 1)} className="grid size-9 place-items-center rounded-full border border-line hover:border-foreground disabled:opacity-30"><Plus className="size-4" aria-hidden /></button>
      </div>
    </div>
  )
}
export function GuestPicker({ value, onChange, showRooms, maxGuests = 20, minAdults = 1, label = 'Guests', className, dark, align }: { value: Guests; onChange: (g: Guests) => void; showRooms?: boolean; maxGuests?: number; minAdults?: number; label?: string; className?: string; dark?: boolean; align?: 'left' | 'right' }) {
  const total = value.adults + value.children
  const summary = `${plural(total, 'guest')}${showRooms ? ` · ${plural(value.rooms ?? 1, 'room')}` : ''}`
  return (
    <Popover align={align} className="w-[min(92vw,340px)]" trigger={({ toggle, open, id, ref }) => (
      <button ref={ref} type="button" onClick={toggle} aria-expanded={open} aria-controls={id} className={cn('flex h-14 w-full items-center gap-3 rounded-lg border px-4 text-left transition-colors', dark ? 'border-white/20 bg-white/5 hover:border-white/50' : 'border-line bg-surface hover:border-foreground/30', className)}>
        <Users className="size-4 shrink-0 text-accent" aria-hidden />
        <span className="min-w-0"><span className="block text-[11px] font-semibold uppercase tracking-widest text-muted">{label}</span><span className="block truncate text-sm">{summary}</span></span>
      </button>)}>
      {(close) => (
        <div className="divide-y divide-line">
          <Stepper label="Adults" hint="Age 13+" value={value.adults} min={minAdults} max={Math.max(minAdults, maxGuests - value.children)} onChange={(adults) => onChange({ ...value, adults })} />
          <Stepper label="Children" hint="Age 0–12" value={value.children} min={0} max={Math.max(0, maxGuests - value.adults)} onChange={(children) => onChange({ ...value, children })} />
          {showRooms && <Stepper label="Rooms" value={value.rooms ?? 1} min={1} max={10} onChange={(rooms) => onChange({ ...value, rooms })} />}
          <div className="pt-3"><Button size="sm" className="w-full" onClick={close}>Done</Button></div>
        </div>)}
    </Popover>
  )
}
