import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Alert, Skeleton } from '@/components/ui/Feedback'
import { AdminHeader, BarChart, DataTable, StatCard, StatusBadge } from '@/components/admin/AdminUi'
import { useAuth } from '@/app/AuthProvider'
import { store } from '@/services/store'
import { useSeo } from '@/hooks/useSeo'
import { bookingsByMonth, byCategory, lastMonths, occupancy, revenueByMonth } from '@/lib/analytics'
import { fmtDate, money, titleCase } from '@/lib/format'
import { isDemoMode, showDemoNotices } from '@/lib/env'
import { today, addDays } from '@shared/dates.ts'

export default function DashboardPage() {
  useSeo({ title: 'Admin · Overview', noindex: true })
  const { can, profile } = useAuth()
  const q = useQuery({ queryKey: ['admin', 'dashboard'], queryFn: async () => {
    const [bookings, payments, refunds, items, units, enq, evEnq, dining] = await Promise.all([store.list('bookings'), store.list('payments'), store.list('refunds'), store.list('booking_items'), store.list('accommodation_units'), store.list('enquiries'), store.list('event_enquiries'), store.list('dining_reservations')])
    return { bookings, payments, refunds, items, units, enq, evEnq, dining }
  } })
  if (q.isLoading || !q.data) return <Skeleton className="h-96" />
  const { bookings, payments, refunds, items, units, enq, evEnq, dining } = q.data
  const t = today(), months = lastMonths(6)
  const live = new Set(bookings.filter((b) => ['confirmed', 'partially_paid', 'completed'].includes(b.status)).map((b) => b.id))
  const monthKey = t.slice(0, 7)
  const rev = revenueByMonth(payments, refunds, months), thisMonth = rev.find((r) => r.month === monthKey)?.value ?? 0
  const arrivals = bookings.filter((b) => b.category === 'accommodation' && b.start_date === t && live.has(b.id)).length
  const departures = bookings.filter((b) => b.category === 'accommodation' && b.end_date === t && live.has(b.id)).length
  const awaiting = bookings.filter((b) => b.status === 'awaiting_payment'), pendingRefunds = refunds.filter((r) => r.status === 'requested').length
  const outstanding = bookings.filter((b) => live.has(b.id) && b.status !== 'completed').reduce((s, b) => s + Math.max(0, b.total_minor - b.amount_paid_minor), 0)
  const occ = occupancy(items, live, units.filter((u) => u.status === 'active').length, t, addDays(t, 30))
  const openEnq = enq.filter((e) => e.status === 'new').length + evEnq.filter((e) => e.status === 'new').length + dining.filter((d) => d.status === 'requested').length
  const recent = [...bookings].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8)
  const cat = byCategory(bookings)
  return (
    <div>
      <AdminHeader title={`Welcome${profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}`} intro="Figures are calculated live from the database." />
      {isDemoMode && showDemoNotices && <Alert tone="warning" className="mb-6">Demo mode: figures are computed from generated sample bookings and sandbox payments, not real trading.</Alert>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Arrivals today" value={arrivals} hint={`${departures} departures`} />
        <StatCard label="Occupancy (next 30 days)" value={`${Math.round(occ * 100)}%`} hint={`${units.filter((u) => u.status === 'active').length} active units`} />
        {can('payments.read') && <StatCard label="Net revenue this month" value={money(thisMonth)} hint="Succeeded payments minus completed refunds" />}
        {can('payments.read') && <StatCard label="Outstanding balances" value={money(outstanding)} />}
        <StatCard label="Awaiting payment" value={awaiting.length} hint="Holds expire automatically" />
        <StatCard label="Refunds to review" value={pendingRefunds} tone={pendingRefunds ? 'danger' : undefined} />
        <StatCard label="Open enquiries" value={openEnq} hint="Contact, events, table requests" />
        <StatCard label="Total bookings" value={bookings.length} />
      </div>
      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        {can('payments.read') && <section aria-labelledby="rv"><h2 id="rv" className="mb-3 font-serif text-2xl">Net revenue, 6 months</h2><BarChart label="Net revenue by month" data={rev} format={(n) => money(n)} /></section>}
        <section aria-labelledby="bk"><h2 id="bk" className="mb-3 font-serif text-2xl">Bookings created, 6 months</h2><BarChart label="Bookings by month" data={bookingsByMonth(bookings, months)} /></section>
      </div>
      <section className="mt-10" aria-labelledby="cat"><h2 id="cat" className="mb-3 font-serif text-2xl">Value by category</h2>
        <div className="grid gap-4 sm:grid-cols-3">{cat.map((c) => <StatCard key={c.category} label={titleCase(c.category)} value={money(c.value)} hint={`${c.count} confirmed bookings`} />)}</div></section>
      <section className="mt-10" aria-labelledby="rc"><div className="mb-3 flex items-end justify-between"><h2 id="rc" className="font-serif text-2xl">Recent bookings</h2><Link className="text-sm underline" to="/admin/bookings">All bookings</Link></div>
        <DataTable rows={recent} caption="Recent bookings" cols={[{ key: 'r', header: 'Reference', cell: (b) => <span className="font-mono">{b.reference}</span> }, { key: 'g', header: 'Guest', cell: (b) => b.guest_name }, { key: 'd', header: 'Start', cell: (b) => fmtDate(b.start_date) }, { key: 's', header: 'Status', cell: (b) => <StatusBadge status={b.status} /> }, { key: 't', header: 'Total', align: 'right', cell: (b) => money(b.total_minor, b.currency) }]} /></section>
    </div>
  )
}
