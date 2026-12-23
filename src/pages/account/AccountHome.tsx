import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button, LinkButton } from '@/components/ui/Button'
import { Badge, EmptyState, Skeleton } from '@/components/ui/Feedback'
import { useAuth } from '@/app/AuthProvider'
import { store } from '@/services/store'
import { eq } from '@/services/store/types'
import { useSeo } from '@/hooks/useSeo'
import { BOOKING_STATUS_LABEL, fmtDate, money } from '@/lib/format'

export const useMyBookings = () => {
  const { user } = useAuth()
  return useQuery({ queryKey: ['my-bookings', user?.id], enabled: !!user, queryFn: () => store.list('bookings', { filters: [eq('user_id', user!.id)], order: [{ col: 'created_at', asc: false }] }) })
}
export default function AccountHome() {
  useSeo({ title: 'My account', noindex: true })
  const { profile } = useAuth()
  const q = useMyBookings()
  const today = new Date().toISOString().slice(0, 10)
  const upcoming = (q.data ?? []).filter((b) => ['confirmed', 'partially_paid', 'awaiting_payment'].includes(b.status) && (b.start_date ?? today) >= today).sort((a, b) => (a.start_date ?? '').localeCompare(b.start_date ?? ''))
  return (
    <div>
      <h1 className="h1">Your trips</h1>
      <section className="mt-10" aria-labelledby="up"><h2 id="up" className="font-serif text-2xl">Upcoming</h2>
        {q.isLoading ? <Skeleton className="mt-4 h-28" /> : upcoming.length === 0 ? <EmptyState title="No upcoming bookings" body="Plan something wonderful." action={<LinkButton to="/accommodation" variant="outline">Browse stays</LinkButton>} /> :
          <ul className="mt-4 grid gap-3">{upcoming.map((b) => <li key={b.id}><Link to={`/account/bookings/${b.reference}`} className="flex items-center justify-between gap-4 rounded-lg border border-line p-4 hover:bg-foreground/5"><div><p className="font-medium">{b.reference}</p><p className="text-sm text-muted">{fmtDate(b.start_date)} · {money(b.total_minor, b.currency)}</p></div><Badge>{BOOKING_STATUS_LABEL[b.status]}</Badge></Link></li>)}</ul>}
      </section>
      <p className="mt-8 text-sm text-muted">{(q.data ?? []).length} booking(s) in total. <Link className="underline" to="/account/bookings">View all</Link></p>
    </div>
  )
}
