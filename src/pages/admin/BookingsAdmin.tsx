import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Alert, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { SelectField, TextArea, TextField } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui'
import { AdminHeader, DataTable, StatusBadge } from '@/components/admin/AdminUi'
import { useAuth } from '@/app/AuthProvider'
import { api } from '@/services/api'
import { store } from '@/services/store'
import { useSeo } from '@/hooks/useSeo'
import { BOOKING_STATUS_LABEL, PAYMENT_STATUS_LABEL, fmtDate, money, titleCase } from '@/lib/format'
import type { Booking } from '@/types/db'

export default function BookingsAdmin() {
  useSeo({ title: 'Admin · Bookings', noindex: true })
  const { can } = useAuth()
  const [q, setQ] = useState(''), [status, setStatus] = useState('all'), [cat, setCat] = useState('all'), [from, setFrom] = useState(''), [to, setTo] = useState(''), [open, setOpen] = useState<string | null>(null)
  const list = useQuery({ queryKey: ['admin', 'bookings'], queryFn: () => store.list('bookings', { order: [{ col: 'created_at', asc: false }] }) })
  const rows = useMemo(() => (list.data ?? []).filter((b) => (status === 'all' || b.status === status) && (cat === 'all' || b.category === cat) && (!from || (b.start_date ?? '') >= from) && (!to || (b.start_date ?? '') <= to) && (!q || `${b.reference} ${b.guest_name} ${b.guest_email}`.toLowerCase().includes(q.toLowerCase()))), [list.data, q, status, cat, from, to])
  const csv = () => {
    const head = ['reference', 'status', 'payment', 'category', 'guest', 'email', 'start', 'end', 'total', 'paid']
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const body = rows.map((b) => [b.reference, b.status, b.payment_status, b.category, b.guest_name, b.guest_email, b.start_date, b.end_date, b.total_minor / 100, b.amount_paid_minor / 100].map(esc).join(','))
    const url = URL.createObjectURL(new Blob([[head.join(','), ...body].join('\n')], { type: 'text/csv' })); const a = document.createElement('a'); a.href = url; a.download = 'bookings.csv'; a.click(); URL.revokeObjectURL(url)
  }
  return (
    <div>
      <AdminHeader title="Bookings" intro="All reservations across stays, experiences and packages." actions={<Button variant="outline" onClick={csv} disabled={!rows.length}>Export CSV</Button>} />
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <TextField label="Search" hideLabel placeholder="Reference, name, email" value={q} onChange={(e) => setQ(e.target.value)} />
        <SelectField label="Status" hideLabel value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All statuses</option>{Object.entries(BOOKING_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</SelectField>
        <SelectField label="Category" hideLabel value={cat} onChange={(e) => setCat(e.target.value)}><option value="all">All categories</option><option value="accommodation">Accommodation</option><option value="experience">Experience</option><option value="package">Package</option></SelectField>
        <TextField label="Start from" type="date" hideLabel aria-label="Start from" value={from} onChange={(e) => setFrom(e.target.value)} /><TextField label="Start to" type="date" hideLabel aria-label="Start to" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      {list.isLoading ? <Skeleton className="h-64" /> : list.error ? <ErrorState error={list.error} onRetry={() => void list.refetch()} /> :
        <DataTable<Booking> rows={rows} caption="Bookings" onRow={(b) => setOpen(b.reference)} empty="No bookings match." cols={[
          { key: 'r', header: 'Reference', cell: (b) => <span className="font-mono font-medium">{b.reference}</span> }, { key: 'g', header: 'Guest', cell: (b) => <>{b.guest_name}<br /><span className="text-xs text-muted">{b.guest_email}</span></> }, { key: 'c', header: 'Type', cell: (b) => titleCase(b.category) }, { key: 'd', header: 'Start', cell: (b) => fmtDate(b.start_date) },
          { key: 't', header: 'Total', align: 'right', cell: (b) => money(b.total_minor, b.currency) }, { key: 's', header: 'Status', cell: (b) => <StatusBadge status={b.status} /> }, { key: 'p', header: 'Payment', cell: (b) => PAYMENT_STATUS_LABEL[b.payment_status] }]} />}
      <p className="mt-3 text-xs text-muted">{rows.length} of {list.data?.length ?? 0} bookings{can('bookings.write') ? '' : ' · read-only'}</p>
      {open && <Detail reference={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

function Detail({ reference, onClose }: { reference: string; onClose: () => void }) {
  const { can } = useAuth(), qc = useQueryClient(), { toast } = useToast()
  const q = useQuery({ queryKey: ['admin-booking', reference], queryFn: () => api.getBooking(reference) })
  const [mode, setMode] = useState<null | 'cancel' | 'pay' | 'edit'>(null)
  const [reason, setReason] = useState(''), [refund, setRefund] = useState<'policy' | 'full' | 'none'>('policy')
  const [amt, setAmt] = useState(''), [method, setMethod] = useState<'cash' | 'bank' | 'mpesa' | 'card'>('cash'), [ref, setRef] = useState('')
  const [edit, setEdit] = useState({ guest_name: '', guest_email: '', guest_phone: '', special_requests: '' })
  const [error, setError] = useState<string | null>(null)
  const done = (msg: string) => () => { toast(msg); setMode(null); setError(null); void qc.invalidateQueries() }
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : 'Action failed')
  const b = q.data?.booking
  const confirm = useMutation({ mutationFn: () => api.admin.confirmBooking(b!.id), onSuccess: done('Booking confirmed'), onError: fail })
  const complete = useMutation({ mutationFn: () => api.admin.completeBooking(b!.id), onSuccess: done('Marked completed'), onError: fail })
  const cancel = useMutation({ mutationFn: () => api.admin.cancelBooking(b!.id, { reason, refund }), onSuccess: done('Booking cancelled'), onError: fail })
  const pay = useMutation({ mutationFn: () => api.admin.recordManualPayment(b!.id, { amountMinor: Math.round(Number(amt) * 100), method, reference: ref || null }), onSuccess: done('Payment recorded'), onError: fail })
  const modify = useMutation({ mutationFn: () => api.admin.modifyBooking(b!.id, { ...edit, guest_phone: edit.guest_phone || null, special_requests: edit.special_requests || null }), onSuccess: done('Booking updated'), onError: fail })
  const d = q.data
  const live = b && !['cancelled', 'expired', 'refunded', 'completed'].includes(b.status)
  return (
    <Modal open onClose={onClose} title={`Booking ${reference}`} wide>
      {q.isLoading ? <Skeleton className="h-48" /> : !d || !b ? <p>Not found.</p> : (
        <div className="grid gap-6 text-sm">
          <div className="flex flex-wrap items-center gap-3"><h2 className="font-serif text-3xl">{b.reference}</h2><StatusBadge status={b.status} /><span className="text-muted">{PAYMENT_STATUS_LABEL[b.payment_status]}</span></div>
          <dl className="grid gap-1 sm:grid-cols-[130px_1fr]"><dt className="text-muted">Guest</dt><dd>{b.guest_name} · {b.guest_email} · {b.guest_phone ?? '—'}</dd><dt className="text-muted">Dates</dt><dd>{fmtDate(b.start_date)}{b.end_date ? ` → ${fmtDate(b.end_date)}` : ''}</dd><dt className="text-muted">Total / paid</dt><dd>{money(b.total_minor, b.currency)} / {money(b.amount_paid_minor, b.currency)}{b.amount_refunded_minor ? ` (refunded ${money(b.amount_refunded_minor, b.currency)})` : ''}</dd>{b.special_requests && <><dt className="text-muted">Requests</dt><dd>{b.special_requests}</dd></>}{b.cancellation_requested_at && <><dt className="text-muted">Cancellation</dt><dd className="text-danger">Requested {fmtDate(b.cancellation_requested_at)}: {b.cancellation_reason}</dd></>}{b.hold_expires_at && b.status === 'awaiting_payment' && <><dt className="text-muted">Hold expires</dt><dd>{fmtDate(b.hold_expires_at, { dateStyle: 'medium', timeStyle: 'short' })}</dd></>}</dl>
          <div><h3 className="mb-2 font-medium">Items</h3><ul>{d.items.map((i) => <li key={i.id} className="border-b border-line py-1.5">{i.description}</li>)}</ul></div>
          <div><h3 className="mb-2 font-medium">Payments</h3>{d.payments.length ? <ul>{d.payments.map((p) => <li key={p.id} className="flex justify-between border-b border-line py-1.5"><span>{fmtDate(p.created_at)} · {p.method}{p.is_sandbox ? ' (sandbox)' : ''} · {p.status}</span><span className="tabular-nums">{money(p.amount_minor, p.currency)}</span></li>)}</ul> : <p className="text-muted">None.</p>}</div>
          <div><h3 className="mb-2 font-medium">Status history</h3><ol className="text-muted">{d.history.map((h) => <li key={h.id}>{fmtDate(h.created_at, { dateStyle: 'medium', timeStyle: 'short' })} — {h.from_status ?? 'new'} → {h.to_status}{h.note ? ` (${h.note})` : ''}</li>)}</ol></div>
          {error && <Alert tone="danger">{error}</Alert>}
          {can('bookings.write') && live && !mode && <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            {['pending', 'awaiting_payment', 'partially_paid'].includes(b.status) && <Button loading={confirm.isPending} onClick={() => confirm.mutate()}>Confirm booking</Button>}
            {['confirmed', 'partially_paid'].includes(b.status) && <Button variant="outline" loading={complete.isPending} onClick={() => complete.mutate()}>Mark completed</Button>}
            {can('payments.read') && <Button variant="outline" onClick={() => setMode('pay')}>Record payment</Button>}
            <Button variant="outline" onClick={() => { setEdit({ guest_name: b.guest_name, guest_email: b.guest_email, guest_phone: b.guest_phone ?? '', special_requests: b.special_requests ?? '' }); setMode('edit') }}>Edit details</Button>
            {can('bookings.cancel') && <Button variant="danger" onClick={() => setMode('cancel')}>Cancel…</Button>}</div>}
          {mode === 'cancel' && <div className="grid gap-3 border-t border-line pt-4"><p className="text-muted">Policy refund estimate if cancelled now: <strong>{money(d.refundEstimateMinor, b.currency)}</strong>. Refunds are queued for approval; money moves only after provider confirmation.</p><SelectField label="Refund" value={refund} onChange={(e) => setRefund(e.target.value as typeof refund)}><option value="policy">Per cancellation policy</option><option value="full">Full refund (goodwill)</option><option value="none">No refund</option></SelectField><TextArea label="Reason (required)" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /><div className="flex gap-2"><Button variant="danger" disabled={reason.trim().length < 3} loading={cancel.isPending} onClick={() => cancel.mutate()}>Cancel booking</Button><Button variant="ghost" onClick={() => setMode(null)}>Back</Button></div></div>}
          {mode === 'pay' && <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-3"><TextField label="Amount (KES)" type="number" min="0" step="0.01" value={amt} onChange={(e) => setAmt(e.target.value)} /><SelectField label="Method" value={method} onChange={(e) => setMethod(e.target.value as typeof method)}><option value="cash">Cash</option><option value="bank">Bank transfer</option><option value="mpesa">M-Pesa (manual)</option><option value="card">Card (manual)</option></SelectField><TextField label="Reference" value={ref} onChange={(e) => setRef(e.target.value)} /><div className="flex gap-2 sm:col-span-3"><Button disabled={!(Number(amt) > 0)} loading={pay.isPending} onClick={() => pay.mutate()}>Record payment</Button><Button variant="ghost" onClick={() => setMode(null)}>Back</Button></div></div>}
          {mode === 'edit' && <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2"><TextField label="Name" value={edit.guest_name} onChange={(e) => setEdit({ ...edit, guest_name: e.target.value })} /><TextField label="Email" value={edit.guest_email} onChange={(e) => setEdit({ ...edit, guest_email: e.target.value })} /><TextField label="Phone" value={edit.guest_phone} onChange={(e) => setEdit({ ...edit, guest_phone: e.target.value })} /><TextArea label="Special requests" value={edit.special_requests} onChange={(e) => setEdit({ ...edit, special_requests: e.target.value })} /><div className="flex gap-2 sm:col-span-2"><Button loading={modify.isPending} onClick={() => modify.mutate()}>Save</Button><Button variant="ghost" onClick={() => setMode(null)}>Back</Button></div></div>}
        </div>)}
    </Modal>
  )
}
