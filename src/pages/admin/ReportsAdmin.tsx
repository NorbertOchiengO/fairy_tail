import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Feedback'
import { TextField } from '@/components/ui/Field'
import { AdminHeader, BarChart, DataTable, StatCard } from '@/components/admin/AdminUi'
import { store } from '@/services/store'
import { useSeo } from '@/hooks/useSeo'
import { byCategory, byStatus, lastMonths, revenueByMonth, bookingsByMonth } from '@/lib/analytics'
import { money, titleCase } from '@/lib/format'
import { addDays, today } from '@shared/dates.ts'

const download = (name: string, rows: (string | number)[][]) => {
  const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = name; a.click(); URL.revokeObjectURL(a.href)
}
export default function ReportsAdmin() {
  useSeo({ title: 'Admin · Reports', noindex: true })
  const [from, setFrom] = useState(addDays(today(), -180)), [to, setTo] = useState(today())
  const q = useQuery({ queryKey: ['admin', 'reports'], queryFn: async () => ({ bookings: await store.list('bookings'), payments: await store.list('payments'), refunds: await store.list('refunds'), promos: await store.list('promotions') }) })
  if (q.isLoading || !q.data) return <Skeleton className="h-96" />
  const bookings = q.data.bookings.filter((b) => b.created_at.slice(0, 10) >= from && b.created_at.slice(0, 10) <= to)
  const ids = new Set(bookings.map((b) => b.id)), payments = q.data.payments.filter((p) => ids.has(p.booking_id)), refunds = q.data.refunds.filter((r) => ids.has(r.booking_id))
  const months = lastMonths(12), cats = byCategory(bookings), status = byStatus(bookings)
  const paid = payments.filter((p) => p.status === 'succeeded').reduce((s, p) => s + p.amount_minor, 0), refunded = refunds.filter((r) => r.status === 'completed').reduce((s, r) => s + r.amount_minor, 0)
  const cancelled = bookings.filter((b) => b.status === 'cancelled').length, rate = bookings.length ? Math.round((cancelled / bookings.length) * 100) : 0
  const promo = q.data.promos.map((p) => ({ id: p.id, code: p.code, uses: p.redemption_count, name: p.name })).filter((p) => p.uses > 0)
  return (
    <div><AdminHeader title="Reports" intro="Filter by booking creation date. Revenue figures include test payments while sandbox payments are enabled." actions={<Button variant="outline" onClick={() => download('bookings-report.csv', [['reference', 'category', 'status', 'payment', 'created', 'total', 'paid'], ...bookings.map((b) => [b.reference, b.category, b.status, b.payment_status, b.created_at.slice(0, 10), b.total_minor / 100, b.amount_paid_minor / 100])])}>Export bookings CSV</Button>} />
      <div className="mb-8 flex flex-wrap gap-4"><TextField label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /><TextField label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Bookings" value={bookings.length} /><StatCard label="Collected" value={money(paid)} /><StatCard label="Refunded" value={money(refunded)} /><StatCard label="Cancellation rate" value={`${rate}%`} hint={`${cancelled} cancelled`} /></div>
      <div className="mt-10 grid gap-8 lg:grid-cols-2"><section><h2 className="mb-3 font-serif text-2xl">Net revenue, 12 months</h2><BarChart label="Net revenue by month" data={revenueByMonth(q.data.payments, q.data.refunds, months)} format={(n) => money(n)} /></section><section><h2 className="mb-3 font-serif text-2xl">Bookings, 12 months</h2><BarChart label="Bookings by month" data={bookingsByMonth(q.data.bookings, months)} /></section></div>
      <div className="mt-10 grid gap-8 lg:grid-cols-2"><section><h2 className="mb-3 font-serif text-2xl">By category</h2><DataTable rows={cats.map((c) => ({ ...c, id: c.category }))} caption="By category" cols={[{ key: 'c', header: 'Category', cell: (r) => titleCase(r.category) }, { key: 'n', header: 'Confirmed', cell: (r) => r.count }, { key: 'v', header: 'Value', align: 'right', cell: (r) => money(r.value) }]} /></section>
        <section><h2 className="mb-3 font-serif text-2xl">By status</h2><DataTable rows={status.map((s) => ({ ...s, id: s.status }))} caption="By status" cols={[{ key: 's', header: 'Status', cell: (r) => titleCase(r.status) }, { key: 'n', header: 'Count', align: 'right', cell: (r) => r.count }]} /></section></div>
      <section className="mt-10"><h2 className="mb-3 font-serif text-2xl">Promotion usage</h2><DataTable rows={promo} caption="Promotion usage" empty="No promotions redeemed." cols={[{ key: 'c', header: 'Code', cell: (r) => <span className="font-mono">{r.code}</span> }, { key: 'n', header: 'Name', cell: (r) => r.name }, { key: 'u', header: 'Redemptions', align: 'right', cell: (r) => r.uses }]} /></section>
    </div>
  )
}
