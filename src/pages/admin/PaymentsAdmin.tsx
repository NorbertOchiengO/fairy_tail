import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Alert, Skeleton } from '@/components/ui/Feedback'
import { TextField } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui'
import { AdminHeader, DataTable, StatusBadge } from '@/components/admin/AdminUi'
import { Tabs } from '@/components/admin/helpers'
import { useAuth } from '@/app/AuthProvider'
import { api } from '@/services/api'
import { store } from '@/services/store'
import { useSeo } from '@/hooks/useSeo'
import { fmtDate, money } from '@/lib/format'
import type { Payment, Refund } from '@/types/db'

function useData() {
  return useQuery({ queryKey: ['admin', 'payments'], queryFn: async () => {
    const [payments, refunds, bookings] = await Promise.all([store.list('payments', { order: [{ col: 'created_at', asc: false }] }), store.list('refunds', { order: [{ col: 'created_at', asc: false }] }), store.list('bookings')])
    const ref = (id: string) => bookings.find((b) => b.id === id)?.reference ?? '—'
    return { payments, refunds, ref }
  } })
}
function PaymentsTab() {
  const { can } = useAuth(), qc = useQueryClient(), { toast } = useToast(), data = useData()
  const [target, setTarget] = useState<Payment | null>(null), [amt, setAmt] = useState(''), [why, setWhy] = useState(''), [err, setErr] = useState<string | null>(null)
  const rq = useMutation({ mutationFn: () => api.admin.requestRefund({ paymentId: target!.id, amountMinor: Math.round(Number(amt) * 100), reason: why }), onSuccess: () => { toast('Refund requested for approval'); setTarget(null); void qc.invalidateQueries() }, onError: (e) => setErr(e instanceof Error ? e.message : 'Failed') })
  if (data.isLoading) return <Skeleton className="h-64" />
  return <>
    <DataTable<Payment> rows={data.data?.payments ?? []} caption="Payments" cols={[{ key: 'd', header: 'Date', cell: (p) => fmtDate(p.created_at) }, { key: 'b', header: 'Booking', cell: (p) => <span className="font-mono">{data.data!.ref(p.booking_id)}</span> }, { key: 'm', header: 'Method', cell: (p) => <>{p.method}{p.is_sandbox && <span className="ml-1 rounded bg-warning/20 px-1.5 text-xs">sandbox</span>}</> }, { key: 'k', header: 'Kind', cell: (p) => p.kind }, { key: 's', header: 'Status', cell: (p) => <StatusBadge status={p.status} /> }, { key: 'a', header: 'Amount', align: 'right', cell: (p) => money(p.amount_minor, p.currency) },
      { key: 'x', header: '', cell: (p) => (can('payments.refund') && p.status === 'succeeded' ? <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setTarget(p); setAmt(String(p.amount_minor / 100)); setWhy(''); setErr(null) }}>Refund…</Button> : null) }]} />
    <Modal open={!!target} onClose={() => setTarget(null)} title="Request refund"><div className="grid gap-4">{target && <p className="text-sm text-muted">Payment of {money(target.amount_minor, target.currency)} on {data.data?.ref(target.booking_id)}. A second staff member with refund permission approves before it is processed.</p>}<TextField label="Amount (KES)" type="number" step="0.01" value={amt} onChange={(e) => setAmt(e.target.value)} /><TextField label="Reason" value={why} onChange={(e) => setWhy(e.target.value)} />{err && <Alert tone="danger">{err}</Alert>}<Button loading={rq.isPending} disabled={!(Number(amt) > 0) || why.trim().length < 3} onClick={() => rq.mutate()}>Submit request</Button></div></Modal>
  </>
}
function RefundsTab() {
  const { can } = useAuth(), qc = useQueryClient(), { toast } = useToast(), data = useData()
  const act = useMutation({ mutationFn: async (a: { id: string; kind: 'approve' | 'reject' | 'process' }) => (a.kind === 'process' ? api.admin.processRefund(a.id) : api.admin.reviewRefund(a.id, { approve: a.kind === 'approve' })), onSuccess: () => { toast('Refund updated'); void qc.invalidateQueries() }, onError: (e) => toast(e instanceof Error ? e.message : 'Failed', 'error') })
  if (data.isLoading) return <Skeleton className="h-40" />
  return <DataTable<Refund> rows={data.data?.refunds ?? []} caption="Refunds" empty="No refunds." cols={[{ key: 'd', header: 'Date', cell: (r) => fmtDate(r.created_at) }, { key: 'b', header: 'Booking', cell: (r) => <span className="font-mono">{data.data!.ref(r.booking_id)}</span> }, { key: 'r', header: 'Reason', cell: (r) => r.reason }, { key: 's', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> }, { key: 'a', header: 'Amount', align: 'right', cell: (r) => money(r.amount_minor, r.currency) },
    { key: 'x', header: '', cell: (r) => can('payments.refund') && <div className="flex gap-2">{r.status === 'requested' && <><Button size="sm" onClick={() => act.mutate({ id: r.id, kind: 'approve' })}>Approve</Button><Button size="sm" variant="ghost" onClick={() => act.mutate({ id: r.id, kind: 'reject' })}>Reject</Button></>}{r.status === 'approved' && <Button size="sm" onClick={() => act.mutate({ id: r.id, kind: 'process' })}>Process</Button>}</div> }]} />
}
function Reconcile() {
  const { can } = useAuth()
  const [res, setRes] = useState<{ checked: number; mismatches: { paymentId: string; local: string; provider: string }[] } | null>(null)
  const run = useMutation({ mutationFn: () => api.admin.reconcilePayments(), onSuccess: setRes })
  return <div className="grid max-w-2xl gap-4"><p className="text-sm text-muted">Compares payments marked pending or succeeded locally with the provider’s records. Sandbox payments have no external provider and are reported as such.</p>
    {can('payments.refund') ? <Button className="justify-self-start" loading={run.isPending} onClick={() => run.mutate()}>Run reconciliation</Button> : <Alert tone="info">Requires refund permission.</Alert>}
    {run.error && <Alert tone="danger">{run.error instanceof Error ? run.error.message : 'Failed'}</Alert>}
    {res && <Alert tone={res.mismatches.length ? 'warning' : 'success'}>Checked {res.checked} payments; {res.mismatches.length} mismatch(es).{res.mismatches.map((m) => <span key={m.paymentId} className="block font-mono text-xs">{m.paymentId}: local {m.local} vs provider {m.provider}</span>)}</Alert>}</div>
}
export default function PaymentsAdmin() {
  useSeo({ title: 'Admin · Payments', noindex: true })
  return <div><AdminHeader title="Payments" intro="Payment status is tracked separately from booking status." /><Tabs tabs={[{ id: 'p', label: 'Payments', node: <PaymentsTab /> }, { id: 'r', label: 'Refunds', node: <RefundsTab /> }, { id: 'c', label: 'Reconciliation', node: <Reconcile /> }]} /></div>
}
