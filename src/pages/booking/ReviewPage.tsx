import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Clock } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, EmptyState } from '@/components/ui/Feedback'
import { StepIndicator } from '@/components/booking/StepIndicator'
import { QuoteSummary } from '@/components/booking/QuoteSummary'
import { useBookingDraft, saveToken } from '@/lib/bookingDraft'
import { useCountdown } from '@/hooks/useCountdown'
import { useQuote } from '@/hooks/useQuote'
import { useSeo } from '@/hooks/useSeo'
import { api } from '@/services/api'
import { ApiError } from '@/services/api.types'
import { money } from '@/lib/format'

export default function ReviewPage() {
  useSeo({ title: 'Review booking', noindex: true })
  const nav = useNavigate()
  const { draft, update, set } = useBookingDraft()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cd = useCountdown(draft?.created?.holdExpiresAt)
  const q = useQuote(draft && !draft.created ? draft.request : null)
  if (!draft) return <EmptyState title="Nothing to review" action={<Link className="underline" to="/accommodation">Browse stays</Link>} />
  if (!draft.guest) return <Navigate to="/booking" replace />
  const quote = q.data?.quote?.ok ? q.data.quote.quote : null
  const g = draft.guest

  const create = async () => {
    setBusy(true); setError(null)
    try {
      const r = await api.createBooking({ request: draft.request, guest: { name: g.name, email: g.email, phone: g.phone || null }, specialRequests: g.special || null, payOption: g.payOption })
      saveToken(r.booking.reference, r.accessToken)
      update({ created: { reference: r.booking.reference, accessToken: r.accessToken, holdExpiresAt: r.holdExpiresAt } })
      nav('/booking/payment')
    } catch (e) { setError(e instanceof ApiError ? e.message : 'We could not create your booking. Please try again.') } finally { setBusy(false) }
  }
  const abandon = async () => {
    if (draft.created) { try { await api.releaseHold(draft.created.reference, { accessToken: draft.created.accessToken }) } catch { /* hold expires on its own */ } }
    set(null); nav(draft.backTo ?? '/')
  }
  return (
    <div className="mx-auto max-w-2xl">
      <StepIndicator step={2} /><h1 className="h1">Review your booking</h1>
      <section className="mt-8 rounded-xl border border-line bg-background p-6" aria-label="Booking summary">
        <h2 className="font-serif text-2xl">{draft.title}</h2>{draft.subtitle && <p className="text-sm text-muted">{draft.subtitle}</p>}
        <dl className="mt-4 grid gap-1 text-sm sm:grid-cols-[120px_1fr]"><dt className="text-muted">Guest</dt><dd>{g.name}</dd><dt className="text-muted">Email</dt><dd>{g.email}</dd><dt className="text-muted">Phone</dt><dd>{g.phone}</dd>{g.special && <><dt className="text-muted">Requests</dt><dd>{g.special}</dd></>}</dl>
        <div className="mt-6">{quote ? <QuoteSummary quote={quote} /> : <p className="text-sm text-muted">Calculating price…</p>}</div>
        {quote && <p className="mt-4 text-sm">Due now: <strong>{money(g.payOption === 'deposit' && quote.deposit_applied ? quote.deposit_minor : quote.total_minor, quote.currency)}</strong></p>}
      </section>
      {draft.created ? (
        <div className="mt-6 space-y-4">
          <Alert tone={cd.expired ? 'danger' : 'info'}><Clock className="mr-2 inline size-4" aria-hidden />{cd.expired ? 'Your hold has expired. Please start again.' : <>We’re holding this for you for <strong aria-live="off">{cd.label}</strong>. Complete payment before it ends.</>}</Alert>
          <div className="flex flex-wrap gap-3"><Button size="lg" disabled={cd.expired} onClick={() => nav('/booking/payment')}>Continue to payment</Button><Button variant="outline" onClick={abandon}>Release hold</Button></div>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {error && <Alert tone="danger">{error}</Alert>}
          <p className="text-sm text-muted">Confirming reserves your dates for a short time while you pay. Nothing is charged until you complete payment.</p>
          <div className="flex flex-wrap gap-3"><Button size="lg" loading={busy} disabled={!quote} onClick={create}>Confirm &amp; hold</Button><Button variant="outline" onClick={() => nav('/booking')}>Edit details</Button></div>
        </div>)}
    </div>
  )
}
