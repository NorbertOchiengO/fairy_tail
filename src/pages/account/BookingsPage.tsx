import { Link } from 'react-router-dom'
import { Badge, EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { LinkButton } from '@/components/ui/Button'
import { useMyBookings } from './AccountHome'
import { useSeo } from '@/hooks/useSeo'
import { BOOKING_STATUS_LABEL, PAYMENT_STATUS_LABEL, fmtDate, money, titleCase } from '@/lib/format'

export default function BookingsPage() {
  useSeo({ title: 'My bookings', noindex: true })
  const q = useMyBookings()
  return (
    <div><h1 className="h1">My bookings</h1>
      <div className="mt-8">{q.isLoading ? <Skeleton className="h-40" /> : q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : !q.data?.length ? <EmptyState title="No bookings yet" action={<LinkButton to="/accommodation" variant="outline">Browse stays</LinkButton>} /> :
        <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Your bookings</caption><thead className="border-b border-line text-muted"><tr><th className="py-3 pr-4">Reference</th><th className="pr-4">Type</th><th className="pr-4">Date</th><th className="pr-4">Total</th><th className="pr-4">Status</th><th>Payment</th></tr></thead>
          <tbody>{q.data.map((b) => <tr key={b.id} className="border-b border-line"><td className="py-3 pr-4"><Link className="font-medium underline" to={`/account/bookings/${b.reference}`}>{b.reference}</Link></td><td className="pr-4">{titleCase(b.category)}</td><td className="pr-4">{fmtDate(b.start_date)}</td><td className="pr-4 tabular-nums">{money(b.total_minor, b.currency)}</td><td className="pr-4"><Badge>{BOOKING_STATUS_LABEL[b.status]}</Badge></td><td>{PAYMENT_STATUS_LABEL[b.payment_status]}</td></tr>)}</tbody></table></div>}</div></div>
  )
}
