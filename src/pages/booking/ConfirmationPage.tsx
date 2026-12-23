import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Clock, Printer } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, EmptyState, ErrorState, PageLoader, Badge } from '@/components/ui/Feedback'
import { useBookingDraft, loadToken, readDraft } from '@/lib/bookingDraft'
import { useSeo } from '@/hooks/useSeo'
import { api } from '@/services/api'
import { fmtDate, money, BOOKING_STATUS_LABEL } from '@/lib/format'
import { showDemoNotices } from '@/lib/env'
import { useAuth } from '@/app/AuthProvider'

export default function ConfirmationPage() {
  const { reference = '' } = useParams()
  useSeo({ title: `Booking ${reference}`, noindex: true })
  const { user } = useAuth()
  const { set } = useBookingDraft()
  const token = loadToken(reference) ?? (readDraft()?.created?.reference === reference ? readDraft()!.created!.accessToken : null)
  const q = useQuery({ queryKey: ['booking', reference], queryFn: () => api.getBooking(reference, { accessToken: token }), refetchInterval: (s) => (s.state.data?.booking.status === 'awaiting_payment' ? 4000 : false) })
  if (q.isLoading) return <PageLoader />
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />
  const d = q.data
  if (!d) return <EmptyState title="Booking not found" body="If you booked as a guest, open this page in the same browser you booked from, or contact us with your reference." action={<Link className="underline" to="/contact">Contact us</Link>} />
  const b = d.booking
  const paid = b.payment_status === 'paid' || b.payment_status === 'partially_paid'
  const confirmed = ['confirmed', 'partially_paid', 'completed'].includes(b.status)
  return (
    <div className="mx-auto max-w-2xl">
      <div className="text-center">
        {confirmed ? <CheckCircle2 className="mx-auto size-12 text-success" aria-hidden /> : <Clock className="mx-auto size-12 text-muted" aria-hidden />}
        <h1 className="h1 mt-4">{confirmed ? 'Booking confirmed' : 'Booking ' + (BOOKING_STATUS_LABEL[b.status] ?? b.status).toLowerCase()}</h1>
        <p className="mt-2 text-muted">Reference <strong className="text-foreground">{b.reference}</strong></p>
      </div>
      {showDemoNotices && <Alert tone="warning" className="mt-6">Demonstration booking. No real reservation exists and no email was sent.</Alert>}
      {!confirmed && b.status === 'awaiting_payment' && <Alert tone="info" className="mt-6">Payment has not been confirmed yet. <Link className="underline" to="/booking/payment">Return to payment</Link></Alert>}
      <section className="mt-8 rounded-xl border border-line bg-background p-6" aria-label="Booking details">
        <div className="flex items-center justify-between"><h2 className="font-serif text-2xl">Details</h2><Badge>{BOOKING_STATUS_LABEL[b.status] ?? b.status}</Badge></div>
        <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-[140px_1fr]">
          <dt className="text-muted">Guest</dt><dd>{b.guest_name}</dd><dt className="text-muted">Email</dt><dd>{b.guest_email}</dd>
          {b.start_date && <><dt className="text-muted">Dates</dt><dd>{fmtDate(b.start_date)}{b.end_date && b.end_date !== b.start_date ? ` → ${fmtDate(b.end_date)}` : ''}</dd></>}
          {d.items.map((i) => <><dt key={i.id + 'k'} className="text-muted">Item</dt><dd key={i.id}>{i.description}</dd></>)}
          <dt className="text-muted">Total</dt><dd>{money(b.total_minor, b.currency)}</dd>
          <dt className="text-muted">Paid</dt><dd>{money(b.amount_paid_minor, b.currency)}</dd>
          {b.total_minor > b.amount_paid_minor && paid && <><dt className="text-muted">Balance due</dt><dd>{money(b.total_minor - b.amount_paid_minor, b.currency)}</dd></>}
        </dl>
      </section>
      <p className="mt-4 text-xs text-muted">Keep your reference handy — it is your proof of booking.</p>
      <div className="mt-6 flex flex-wrap gap-3 print:hidden">
        <Button variant="outline" icon={<Printer className="size-4" aria-hidden />} onClick={() => window.print()}>Print</Button>
        {user ? <Link className="inline-flex items-center underline" to={`/account/bookings/${b.reference}`}>View in your account</Link> : <Link className="inline-flex items-center underline" to="/register">Create an account to manage bookings</Link>}
        <Button variant="ghost" onClick={() => set(null)}><Link to="/">Back to home</Link></Button>
      </div>
    </div>
  )
}
