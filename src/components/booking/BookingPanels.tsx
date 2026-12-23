import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { addDays, isISODate, today } from '@shared/dates.ts'
import type { QuoteRequest } from '@shared/types.ts'
import { api } from '@/services/api'
import { useQuote } from '@/hooks/useQuote'
import { useExtras } from '@/hooks/queries'
import { writeDraft } from '@/lib/bookingDraft'
import { Alert, Skeleton } from '@/components/ui/Feedback'
import { Button } from '@/components/ui/Button'
import { CheckboxField } from '@/components/ui/Field'
import { DateRangeField } from './DateRangeField'
import { GuestPicker } from './GuestPicker'
import { QuoteSummary } from './QuoteSummary'
import { fmtDate, fmtDateLong, fmtTime, money, plural } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { AccommodationView, ExperienceView, PackageView } from '@/services/catalog'
import type { Quote, QuoteError } from '@shared/types.ts'

function QuoteBlock({ q, errors, available, reason, loading }: { q?: Quote; errors?: QuoteError[]; available?: boolean; reason?: string; loading: boolean }) {
  if (loading && !q && !errors) return <Skeleton className="mt-5 h-32" />
  return (
    <div className="mt-5" aria-live="polite">
      {errors?.map((e) => <Alert key={e.message} tone="warning" className="mb-3">{e.message}</Alert>)}
      {!errors && available === false && <Alert tone="danger" className="mb-3">{reason ?? 'Not available for that selection.'}</Alert>}
      {q && !errors && <QuoteSummary quote={q} />}
    </div>
  )
}
const panel = 'border border-line bg-surface p-6 shadow-sm lg:sticky lg:top-24'

function ExtrasPicker({ category, selected, onChange }: { category: 'accommodation' | 'experience' | 'package'; selected: Record<string, number>; onChange: (s: Record<string, number>) => void }) {
  const { data } = useExtras()
  const list = (data ?? []).filter((e) => e.applies_to.includes(category))
  if (!list.length) return null
  return (
    <fieldset className="mt-5"><legend className="mb-2 text-sm font-medium">Add to your booking</legend>
      <div className="space-y-2">{list.map((e) => (
        <CheckboxField key={e.id} checked={!!selected[e.id]} onChange={(ev) => { const n = { ...selected }; if (ev.target.checked) n[e.id] = 1; else delete n[e.id]; onChange(n) }}
          label={<span>{e.name} <span className="text-muted">· {money(e.price_minor)}{e.pricing_mode === 'per_person' ? ' pp' : e.pricing_mode === 'per_night' ? ' / night' : ''}</span></span>} />))}</div></fieldset>
  )
}
const extrasList = (s: Record<string, number>) => Object.entries(s).map(([extraId, quantity]) => ({ extraId, quantity }))

// ── Accommodation ────────────────────────────────────────────────────────────
export function AccommodationBookingPanel({ acc }: { acc: AccommodationView }) {
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const start0 = isISODate(sp.get('checkIn')) ? sp.get('checkIn') : null
  const end0 = isISODate(sp.get('checkOut')) ? sp.get('checkOut') : null
  const [start, setStart] = useState(start0)
  const [end, setEnd] = useState(end0)
  const [adults, setAdults] = useState(Number(sp.get('adults')) || Math.min(2, acc.max_guests))
  const [children, setChildren] = useState(Number(sp.get('children')) || 0)
  const [rooms, setRooms] = useState(Number(sp.get('rooms')) || 1)
  const [extras, setExtras] = useState<Record<string, number>>({})
  const [promo, setPromo] = useState('')
  const [appliedPromo, setApplied] = useState('')
  const calendar = useQuery({ queryKey: ['calendar', acc.id], queryFn: () => api.accommodationCalendar({ accommodationId: acc.id, from: today(), to: addDays(today(), 270) }), staleTime: 30_000 })
  useEffect(() => { if (window.location.hash === '#availability') document.getElementById('availability')?.scrollIntoView({ block: 'center' }) }, [])
  const req: QuoteRequest | null = useMemo(() => (start && end ? { category: 'accommodation', accommodationId: acc.id, checkIn: start, checkOut: end, adults, children, rooms, extras: extrasList(extras), promoCode: appliedPromo || null } : null), [start, end, acc.id, adults, children, rooms, extras, appliedPromo])
  const quote = useQuote(req)
  const result = quote.data?.quote
  const ok = !!result?.ok && quote.data?.availability.available
  const go = () => {
    if (!req) return
    writeDraft({ request: req, title: acc.name, subtitle: `${fmtDate(start!)} → ${fmtDate(end!)} · ${plural(adults + children, 'guest')}`, image: acc.cover?.storage_path, backTo: `/accommodation/${acc.slug}` })
    nav('/booking')
  }
  return (
    <aside id="availability" aria-label="Check availability and book" className={panel}>
      <p className="eyebrow">Reserve</p>
      <p className="mt-2 font-serif text-3xl">{acc.fromRateMinor != null ? <>From {money(acc.fromRateMinor)} <span className="font-sans text-sm text-muted">/ night</span></> : 'Check rates'}</p>
      <div className="mt-5 grid gap-2">
        <DateRangeField label="Check-in → check-out" start={start} end={end} availability={calendar.data} showHints onChange={(s, e) => { setStart(s); setEnd(e) }} />
        <GuestPicker showRooms maxGuests={acc.max_guests * 10} value={{ adults, children, rooms }} onChange={(g) => { setAdults(g.adults); setChildren(g.children); setRooms(g.rooms ?? 1) }} />
      </div>
      {calendar.isError && <Alert tone="warning" className="mt-3">Live availability couldn’t be loaded. We’ll still check when you continue.</Alert>}
      <ExtrasPicker category="accommodation" selected={extras} onChange={setExtras} />
      <form className="mt-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); setApplied(promo.trim()) }}>
        <label className="sr-only" htmlFor="promo">Promo code</label>
        <input id="promo" value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase())} placeholder="Promo code" className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-sm uppercase" />
        <Button type="submit" variant="outline" size="md">Apply</Button>
      </form>
      {!req ? <p className="mt-5 text-sm text-muted">Choose your dates to see the full price.</p> : <QuoteBlock q={result?.ok ? result.quote : undefined} errors={result && !result.ok ? result.errors : undefined} available={quote.data?.availability.available} reason={quote.data?.availability.reason} loading={quote.isFetching} />}
      <Button size="lg" className="mt-6 w-full" disabled={!ok} onClick={go}>{ok ? 'Continue to booking' : 'Select available dates'}</Button>
      <p className="mt-3 text-center text-xs text-muted">No payment is taken yet. Prices are confirmed by our server.</p>
    </aside>
  )
}

// ── Experience ───────────────────────────────────────────────────────────────
export function ExperienceBookingPanel({ x }: { x: ExperienceView }) {
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [adults, setAdults] = useState(Math.max(x.min_participants, Number(sp.get('adults')) || 2))
  const [children, setChildren] = useState(0)
  const [extras, setExtras] = useState<Record<string, number>>({})
  const [month, setMonth] = useState<string>('all')
  const sessions = x.sessions
  const months = useMemo(() => [...new Set(sessions.map((s) => s.starts_at.slice(0, 7)))], [sessions])
  const shown = sessions.filter((s) => month === 'all' || s.starts_at.startsWith(month)).slice(0, 24)
  const req: QuoteRequest | null = sessionId ? { category: 'experience', experienceId: x.id, sessionId, adults, children, extras: extrasList(extras) } : null
  const quote = useQuote(req)
  const result = quote.data?.quote
  const ok = !!result?.ok && quote.data?.availability.available
  const sel = sessions.find((s) => s.id === sessionId)
  return (
    <aside id="sessions" aria-label="Choose a session and book" className={panel}>
      <p className="eyebrow">Book this experience</p>
      <p className="mt-2 font-serif text-3xl">{money(x.price_minor)} <span className="font-sans text-sm text-muted">/ person</span></p>
      {sessions.length === 0 ? <Alert tone="warning" className="mt-5">There are no upcoming sessions right now. Please check back soon or contact us.</Alert> : (
        <>
          {months.length > 1 && <div className="mt-5 flex gap-2 overflow-x-auto no-scrollbar" role="tablist" aria-label="Month">{['all', ...months].map((m) => <button key={m} role="tab" aria-selected={month === m} onClick={() => setMonth(m)} className={cn('shrink-0 rounded-full border px-3 py-1.5 text-xs', month === m ? 'border-foreground bg-foreground text-background' : 'border-line text-muted')}>{m === 'all' ? 'All' : fmtDate(`${m}-01`, { month: 'short', year: 'numeric' })}</button>)}</div>}
          <fieldset className="mt-4"><legend className="mb-2 text-sm font-medium">Available sessions</legend>
            <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {shown.map((s) => {
                const left = s.capacity - s.reserved_count
                const full = left <= 0
                return (
                  <li key={s.id}><label className={cn('flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm transition-colors', sessionId === s.id ? 'border-foreground bg-foreground/5' : 'border-line hover:border-foreground/40', full && 'cursor-not-allowed opacity-50')}>
                    <span className="flex items-center gap-3"><input type="radio" name="session" disabled={full} checked={sessionId === s.id} onChange={() => setSessionId(s.id)} className="accent-[var(--accent-fill)]" /><span><span className="block font-medium">{fmtDate(s.starts_at, { weekday: 'short', day: 'numeric', month: 'short' })}</span><span className="text-muted">{fmtTime(s.starts_at)}</span></span></span>
                    <span className={cn('text-xs', full ? 'text-danger' : left <= 3 ? 'text-warning' : 'text-muted')}>{full ? 'Full' : left <= 3 ? `${left} left` : `${left} spaces`}</span></label></li>)
              })}
            </ul></fieldset>
          <div className="mt-4"><GuestPicker label="Participants" minAdults={1} maxGuests={x.max_participants} value={{ adults, children }} onChange={(g) => { setAdults(g.adults); setChildren(g.children) }} />
            {x.min_age != null && <p className="mt-2 text-xs text-muted">Minimum age {x.min_age}.{x.min_participants > 1 && ` Minimum ${x.min_participants} participants.`}</p>}</div>
          <ExtrasPicker category="experience" selected={extras} onChange={setExtras} />
          {!req ? <p className="mt-5 text-sm text-muted">Pick a session to see the full price.</p> : <QuoteBlock q={result?.ok ? result.quote : undefined} errors={result && !result.ok ? result.errors : undefined} available={quote.data?.availability.available} reason={quote.data?.availability.reason} loading={quote.isFetching} />}
          <Button size="lg" className="mt-6 w-full" disabled={!ok} onClick={() => { if (!req || !sel) return; writeDraft({ request: req, title: x.name, subtitle: `${fmtDateLong(sel.starts_at.slice(0, 10))} · ${fmtTime(sel.starts_at)} · ${plural(adults + children, 'participant')}`, image: x.cover?.storage_path, backTo: `/experiences/${x.slug}` }); nav('/booking') }}>{ok ? 'Continue to booking' : 'Select a session'}</Button>
        </>)}
    </aside>
  )
}

// ── Package ──────────────────────────────────────────────────────────────────
export function PackageBookingPanel({ p }: { p: PackageView }) {
  const nav = useNavigate()
  const [depId, setDepId] = useState<string | null>(null)
  const [adults, setAdults] = useState(Math.max(p.min_travellers, 2))
  const [children, setChildren] = useState(0)
  const [singles, setSingles] = useState(0)
  const [extras, setExtras] = useState<Record<string, number>>({})
  const req: QuoteRequest | null = depId ? { category: 'package', packageId: p.id, departureId: depId, adults, children, singleRooms: singles, extras: extrasList(extras) } : null
  const quote = useQuote(req)
  const result = quote.data?.quote
  const ok = !!result?.ok && quote.data?.availability.available
  const dep = p.departures.find((d) => d.id === depId)
  return (
    <aside id="departures" aria-label="Choose a departure and book" className={panel}>
      <p className="eyebrow">Book this package</p>
      <p className="mt-2 font-serif text-3xl">{money(p.price_per_person_minor)} <span className="font-sans text-sm text-muted">/ person</span></p>
      {p.departures.length === 0 ? <Alert tone="warning" className="mt-5">No departures are open right now. <a className="underline" href="#custom">Ask about a custom date</a>.</Alert> : (
        <>
          <fieldset className="mt-5"><legend className="mb-2 text-sm font-medium">Departures</legend>
            <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">{p.departures.slice(0, 20).map((d) => {
              const left = d.seats_total - d.seats_reserved
              return <li key={d.id}><label className={cn('flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm', depId === d.id ? 'border-foreground bg-foreground/5' : 'border-line hover:border-foreground/40', left <= 0 && 'cursor-not-allowed opacity-50')}>
                <span className="flex items-center gap-3"><input type="radio" name="dep" disabled={left <= 0} checked={depId === d.id} onChange={() => setDepId(d.id)} className="accent-[var(--accent-fill)]" /><span><span className="block font-medium">{fmtDate(d.departs_on, { weekday: 'short', day: 'numeric', month: 'short' })}</span><span className="text-muted">→ {fmtDate(d.returns_on, { day: 'numeric', month: 'short' })}</span></span></span>
                <span className={cn('text-xs', left <= 0 ? 'text-danger' : left <= 3 ? 'text-warning' : 'text-muted')}>{left <= 0 ? 'Sold out' : left <= 3 ? `${left} seats left` : `${left} seats`}</span></label></li>
            })}</ul></fieldset>
          <div className="mt-4"><GuestPicker label="Travellers" maxGuests={p.max_travellers} value={{ adults, children }} onChange={(g) => { setAdults(g.adults); setChildren(g.children); setSingles((s) => Math.min(s, g.adults)) }} />
            <p className="mt-2 text-xs text-muted">{p.min_travellers === p.max_travellers ? `${p.max_travellers} travellers` : `${p.min_travellers}–${p.max_travellers} travellers`}</p></div>
          {p.single_supplement_minor > 0 && <CheckboxField className="mt-4" checked={singles > 0} onChange={(e) => setSingles(e.target.checked ? 1 : 0)} label={<span>I need a single room <span className="text-muted">· +{money(p.single_supplement_minor)}</span></span>} />}
          <ExtrasPicker category="package" selected={extras} onChange={setExtras} />
          {!req ? <p className="mt-5 text-sm text-muted">Choose a departure to see the full price.</p> : <QuoteBlock q={result?.ok ? result.quote : undefined} errors={result && !result.ok ? result.errors : undefined} available={quote.data?.availability.available} reason={quote.data?.availability.reason} loading={quote.isFetching} />}
          <Button size="lg" className="mt-6 w-full" disabled={!ok} onClick={() => { if (!req || !dep) return; writeDraft({ request: req, title: p.name, subtitle: `${fmtDate(dep.departs_on)} → ${fmtDate(dep.returns_on)} · ${plural(adults + children, 'traveller')}`, image: p.cover?.storage_path, backTo: `/packages/${p.slug}` }); nav('/booking') }}>{ok ? 'Continue to booking' : 'Select a departure'}</Button>
        </>)}
    </aside>
  )
}
