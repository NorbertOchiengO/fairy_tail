import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/Button'
import { Alert, EmptyState } from '@/components/ui/Feedback'
import { CheckboxField, TextArea, TextField } from '@/components/ui/Field'
import { Media } from '@/components/media/Media'
import { StepIndicator } from '@/components/booking/StepIndicator'
import { QuoteSummary } from '@/components/booking/QuoteSummary'
import { useAuth } from '@/app/AuthProvider'
import { useBookingDraft } from '@/lib/bookingDraft'
import { useExtras } from '@/hooks/queries'
import { useQuote } from '@/hooks/useQuote'
import { useSeo } from '@/hooks/useSeo'
import { guestDetailsSchema, type GuestDetailsInput } from '@/schemas/forms'
import { money } from '@/lib/format'
import type { QuoteRequest } from '@shared/types.ts'

export default function BookingPage() {
  useSeo({ title: 'Your details', noindex: true })
  const nav = useNavigate()
  const { draft, update } = useBookingDraft()
  const { profile, user } = useAuth()
  const extras = useExtras()
  const [promo, setPromo] = useState(draft?.request.promoCode ?? '')
  const request = draft?.request ?? null
  const q = useQuote(request)
  const f = useForm<GuestDetailsInput>({ resolver: zodResolver(guestDetailsSchema), defaultValues: { name: draft?.guest?.name ?? profile?.full_name ?? '', email: draft?.guest?.email ?? user?.email ?? '', phone: draft?.guest?.phone ?? profile?.phone ?? '', special: draft?.guest?.special ?? '', payOption: draft?.guest?.payOption ?? 'deposit', terms: undefined as never } })
  const applicable = useMemo(() => (extras.data ?? []).filter((e) => request && e.applies_to.includes(request.category)), [extras.data, request])
  if (!draft || !request) return <EmptyState title="Nothing to book yet" body="Choose a stay, experience or package first." action={<Link className="underline" to="/accommodation">Browse stays</Link>} />
  if (draft.created) return <Navigate to="/booking/review" replace />
  const patchReq = (p: Partial<QuoteRequest>) => update({ request: { ...request, ...p } as QuoteRequest })
  const chosen = request.extras ?? []
  const qty = (id: string) => chosen.find((e) => e.extraId === id)?.quantity ?? 0
  const setQty = (id: string, n: number) => patchReq({ extras: [...chosen.filter((e) => e.extraId !== id), ...(n > 0 ? [{ extraId: id, quantity: n }] : [])] })
  const quote = q.data?.quote
  const errors = quote && !quote.ok ? quote.errors : []
  const avail = q.data?.availability
  const blocked = !quote?.ok || (avail && !avail.available)
  const payOption = f.watch('payOption')
  const submit = (v: GuestDetailsInput) => { update({ guest: { name: v.name, email: v.email, phone: v.phone, special: v.special ?? '', payOption: v.payOption } }); nav('/booking/review') }

  return (
    <div className="grid gap-10 pb-20 lg:pb-0 lg:grid-cols-[1fr_380px]">
      <div>
        <StepIndicator step={1} /><h1 className="h1">Your details</h1>
        <form onSubmit={f.handleSubmit(submit)} noValidate className="mt-8 grid gap-6" aria-label="Guest details">
          <p className="text-sm text-muted">{user ? 'Booking as ' + user.email : <>Booking as a guest. <Link className="underline" to="/login?next=/booking">Sign in</Link> to track it in your account.</>}</p>
          <TextField label="Full name" autoComplete="name" error={f.formState.errors.name?.message} {...f.register('name')} />
          <div className="grid gap-6 sm:grid-cols-2"><TextField label="Email" type="email" autoComplete="email" error={f.formState.errors.email?.message} {...f.register('email')} /><TextField label="Phone" type="tel" autoComplete="tel" hint="Used for M-Pesa and arrival updates" error={f.formState.errors.phone?.message} {...f.register('phone')} /></div>
          {applicable.length > 0 && <fieldset><legend className="mb-3 font-serif text-2xl">Add extras</legend><ul className="grid gap-3">{applicable.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-4 rounded-lg border border-line p-4"><div><p className="font-medium">{e.name}</p><p className="text-sm text-muted">{money(e.price_minor)} {e.pricing_mode.replace('_', ' ')}{e.description ? ` · ${e.description}` : ''}</p></div>
              <div className="flex items-center gap-2"><Button size="sm" variant="outline" aria-label={`Remove one ${e.name}`} disabled={!qty(e.id)} onClick={() => setQty(e.id, qty(e.id) - 1)}>−</Button><span className="w-6 text-center tabular-nums" aria-live="polite">{qty(e.id)}</span><Button size="sm" variant="outline" aria-label={`Add one ${e.name}`} onClick={() => setQty(e.id, qty(e.id) + 1)}>+</Button></div></li>))}</ul></fieldset>}
          <div className="flex items-end gap-3"><TextField label="Promo code" value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase())} className="flex-1" /><Button variant="outline" onClick={() => patchReq({ promoCode: promo || null })}>Apply</Button></div>
          {request.promoCode && quote?.ok && !quote.quote.promo && <Alert tone="warning">Code {request.promoCode} was not applied.</Alert>}
          <TextArea label="Special requests (optional)" rows={3} hint="Requests are not guaranteed." error={f.formState.errors.special?.message} {...f.register('special')} />
          {quote?.ok && quote.quote.deposit_applied && <fieldset><legend className="mb-2 font-medium">Pay now</legend>
            <label className="flex items-center gap-2"><input type="radio" value="deposit" {...f.register('payOption')} /> Deposit {money(quote.quote.deposit_minor)} (balance {money(quote.quote.balance_minor)} later)</label>
            <label className="mt-2 flex items-center gap-2"><input type="radio" value="full" {...f.register('payOption')} /> Pay in full {money(quote.quote.total_minor)}</label></fieldset>}
          {!(quote?.ok && quote.quote.deposit_applied) && <input type="hidden" value="full" {...f.register('payOption')} />}
          <CheckboxField label={<>I accept the <Link className="underline" to="/policies/terms" target="_blank">booking terms</Link> and cancellation policy.</>} error={f.formState.errors.terms?.message} {...f.register('terms')} />
          {errors.map((e) => <Alert key={e.code} tone="danger">{e.message}</Alert>)}
          {avail && !avail.available && <Alert tone="danger">{avail.reason ?? 'Sorry, this is no longer available for your selection.'}</Alert>}
          <Button type="submit" size="lg" disabled={!!blocked} className="justify-self-start">Review booking{payOption ? '' : ''}</Button>
        </form>
      </div>
      <aside id="booking-summary" aria-label="Booking summary" className="scroll-mt-4 h-fit rounded-xl border border-line bg-background p-6 lg:sticky lg:top-6">
        <div className="relative mb-5 aspect-[16/10] overflow-hidden rounded-lg"><Media src={draft.image} alt="" className="absolute inset-0" sizes="380px" /></div>
        <h2 className="font-serif text-2xl">{draft.title}</h2>{draft.subtitle && <p className="text-sm text-muted">{draft.subtitle}</p>}
        <div className="mt-5" aria-live="polite">{q.isLoading ? <p className="text-sm text-muted">Calculating price…</p> : quote?.ok ? <QuoteSummary quote={quote.quote} /> : null}</div>
        <p className="mt-4 text-xs text-muted">Final price is calculated and confirmed by our server when you continue.</p>
        {draft.backTo && <Link className="mt-3 inline-block text-sm underline" to={draft.backTo}>Change selection</Link>}
      </aside>
      {quote?.ok && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 border-t border-line bg-background px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 lg:hidden">
          <p className="font-serif text-2xl tabular-nums" aria-label="Total price">{money(quote.quote.total_minor, quote.quote.currency)}</p>
          <a href="#booking-summary" className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">View summary</a>
        </div>
      )}
    </div>
  )
}
