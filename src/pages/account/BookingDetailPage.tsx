import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Alert, Badge, EmptyState, ErrorState, PageLoader } from '@/components/ui/Feedback'
import { TextArea, SelectField, TextField } from '@/components/ui/Field'
import { useToast } from '@/components/ui'
import { useAuth } from '@/app/AuthProvider'
import { api } from '@/services/api'
import { store } from '@/services/store'
import { useSeo } from '@/hooks/useSeo'
import { BOOKING_STATUS_LABEL, PAYMENT_STATUS_LABEL, fmtDate, money } from '@/lib/format'
import { describePolicy } from '@shared/cancellation.ts'

export default function BookingDetailPage() {
  const { id = '' } = useParams()
  useSeo({ title: `Booking ${id}`, noindex: true })
  const { user } = useAuth(), qc = useQueryClient(), { toast } = useToast()
  const q = useQuery({ queryKey: ['booking', id], queryFn: () => api.getBooking(id) })
  const [reason, setReason] = useState('')
  const [confirmCancel, setConfirmCancel] = useState(false)
  const cancel = useMutation({ mutationFn: () => api.requestCancellation({ reference: id, reason }), onSuccess: (r) => { toast(r.autoCancelled ? 'Booking cancelled.' : 'Cancellation requested. Our team will review it.'); setConfirmCancel(false); void qc.invalidateQueries() }, onError: (e) => toast(e instanceof Error ? e.message : 'Failed', 'error') })
  const [rating, setRating] = useState('5'), [body, setBody] = useState('')
  const review = useMutation({
    mutationFn: async () => { const b = q.data!.booking, it = q.data!.items[0]; const itemId = it?.accommodation_id ?? it?.experience_id ?? it?.package_id; if (!itemId) throw new Error('Nothing to review'); await store.insert('reviews', { user_id: user!.id, booking_id: b.id, kind: b.category, item_id: itemId, rating: Number(rating), title: null, body, status: 'pending', author_name: b.guest_name }) },
    onSuccess: () => { toast('Thank you — your review will appear after moderation.'); setBody('') }, onError: (e) => toast(e instanceof Error ? e.message : 'Failed', 'error'),
  })
  if (q.isLoading) return <PageLoader />
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />
  const d = q.data
  if (!d) return <EmptyState title="Booking not found" action={<Link className="underline" to="/account/bookings">My bookings</Link>} />
  const b = d.booking
  const cancellable = ['confirmed', 'partially_paid', 'awaiting_payment', 'pending'].includes(b.status) && !b.cancellation_requested_at
  return (
    <div>
      <p className="eyebrow"><Link to="/account/bookings">My bookings</Link></p>
      <div className="mt-2 flex flex-wrap items-center gap-3"><h1 className="h1">{b.reference}</h1><Badge>{BOOKING_STATUS_LABEL[b.status]}</Badge><Badge>{PAYMENT_STATUS_LABEL[b.payment_status]}</Badge></div>
      {b.cancellation_requested_at && b.status !== 'cancelled' && <Alert tone="info" className="mt-4">Cancellation requested {fmtDate(b.cancellation_requested_at)}. We’ll be in touch.</Alert>}
      <dl className="mt-8 grid gap-2 text-sm sm:grid-cols-[160px_1fr]">
        <dt className="text-muted">Guest</dt><dd>{b.guest_name} · {b.guest_email}</dd>
        {b.start_date && <><dt className="text-muted">Dates</dt><dd>{fmtDate(b.start_date)}{b.end_date && b.end_date !== b.start_date ? ` → ${fmtDate(b.end_date)}` : ''}</dd></>}
        <dt className="text-muted">Total</dt><dd>{money(b.total_minor, b.currency)}</dd><dt className="text-muted">Paid</dt><dd>{money(b.amount_paid_minor, b.currency)}</dd>
        {b.amount_refunded_minor > 0 && <><dt className="text-muted">Refunded</dt><dd>{money(b.amount_refunded_minor, b.currency)}</dd></>}
        {b.special_requests && <><dt className="text-muted">Requests</dt><dd>{b.special_requests}</dd></>}
      </dl>
      <h2 className="mt-10 font-serif text-2xl">Items</h2><ul className="mt-3 grid gap-2 text-sm">{d.items.map((i) => <li key={i.id} className="flex justify-between border-b border-line py-2"><span>{i.description}</span></li>)}</ul>
      <h2 className="mt-10 font-serif text-2xl">Payments</h2>
      {d.payments.length === 0 ? <p className="mt-3 text-sm text-muted">No payments yet.</p> : <ul className="mt-3 grid gap-2 text-sm">{d.payments.map((p) => <li key={p.id} className="flex justify-between border-b border-line py-2"><span>{fmtDate(p.created_at)} · {p.method}{p.is_sandbox ? ' (sandbox)' : ''} · {p.status}</span><span className="tabular-nums">{money(p.amount_minor, p.currency)}</span></li>)}</ul>}
      <h2 className="mt-10 font-serif text-2xl">History</h2><ol className="mt-3 grid gap-2 text-sm">{d.history.map((h) => <li key={h.id} className="text-muted">{fmtDate(h.created_at)} — {BOOKING_STATUS_LABEL[h.to_status] ?? h.to_status}{h.note ? ` (${h.note})` : ''}</li>)}</ol>
      {b.status === 'awaiting_payment' && <Alert tone="info" className="mt-8">This booking is awaiting payment. <Link className="underline" to="/booking/payment">Continue to payment</Link></Alert>}
      {cancellable && <section className="mt-10 rounded-xl border border-line p-6"><h2 className="font-serif text-2xl">Cancel booking</h2>
        {d.policy && <p className="mt-2 text-sm text-muted">{d.policy.name}: {describePolicy(d.policy.rules)}</p>}
        <p className="mt-2 text-sm">If you cancel now, estimated refund: <strong>{money(d.refundEstimateMinor, b.currency)}</strong></p>
        {!confirmCancel ? <Button className="mt-4" variant="outline" onClick={() => setConfirmCancel(true)}>Cancel this booking</Button> : <div className="mt-4 grid gap-3"><TextArea label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={2} /><div className="flex gap-3"><Button variant="danger" loading={cancel.isPending} disabled={reason.trim().length < 3} onClick={() => cancel.mutate()}>Confirm cancellation</Button><Button variant="ghost" onClick={() => setConfirmCancel(false)}>Keep booking</Button></div></div>}</section>}
      {b.status === 'completed' && <section className="mt-10 rounded-xl border border-line p-6"><h2 className="font-serif text-2xl">Leave a review</h2><div className="mt-4 grid gap-4"><SelectField label="Rating" value={rating} onChange={(e) => setRating(e.target.value)}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} / 5</option>)}</SelectField><TextArea label="Your review" value={body} onChange={(e) => setBody(e.target.value)} rows={3} /><Button className="justify-self-start" disabled={body.trim().length < 10} loading={review.isPending} onClick={() => review.mutate()}>Submit review</Button></div></section>}
    </div>
  )
}
