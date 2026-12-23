import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { EmptyState, Skeleton } from '@/components/ui/Feedback'
import { useAuth } from '@/app/AuthProvider'
import { store } from '@/services/store'
import { eq } from '@/services/store/types'
import { useSeo } from '@/hooks/useSeo'
import { fmtDate, money } from '@/lib/format'

export default function PaymentsPage() {
  useSeo({ title: 'Payments', noindex: true })
  const { user } = useAuth()
  const q = useQuery({ queryKey: ['my-payments', user?.id], enabled: !!user, queryFn: async () => {
    const bookings = await store.list('bookings', { filters: [eq('user_id', user!.id)] })
    const ids = new Set(bookings.map((b) => b.id))
    const pays = (await store.list('payments', { filters: [{ col: 'booking_id', op: 'in', value: [...ids] }], order: [{ col: 'created_at', asc: false }] }))
    return pays.map((p) => ({ ...p, ref: bookings.find((b) => b.id === p.booking_id)?.reference ?? '' }))
  } })
  return (
    <div><h1 className="h1">Payments</h1>
      <div className="mt-8">{q.isLoading ? <Skeleton className="h-32" /> : !q.data?.length ? <EmptyState title="No payments yet" /> :
        <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Payment history</caption><thead className="border-b border-line text-muted"><tr><th className="py-3 pr-4">Date</th><th className="pr-4">Booking</th><th className="pr-4">Method</th><th className="pr-4">Status</th><th className="text-right">Amount</th></tr></thead>
          <tbody>{q.data.map((p) => <tr key={p.id} className="border-b border-line"><td className="py-3 pr-4">{fmtDate(p.created_at)}</td><td className="pr-4"><Link className="underline" to={`/account/bookings/${p.ref}`}>{p.ref}</Link></td><td className="pr-4">{p.method}{p.is_sandbox ? ' (sandbox)' : ''}</td><td className="pr-4">{p.status}</td><td className="text-right tabular-nums">{money(p.amount_minor, p.currency)}</td></tr>)}</tbody></table></div>}</div></div>
  )
}
