import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Modal } from '@/components/ui/Modal'
import { Skeleton } from '@/components/ui/Feedback'
import { TextField } from '@/components/ui/Field'
import { AdminHeader, DataTable, StatusBadge } from '@/components/admin/AdminUi'
import { store } from '@/services/store'
import { useSeo } from '@/hooks/useSeo'
import { fmtDate, money } from '@/lib/format'

interface Cust { id: string; name: string; email: string; phone: string | null; registered: boolean; bookings: number; spend: number; last: string | null }
export default function CustomersAdmin() {
  useSeo({ title: 'Admin · Customers', noindex: true })
  const [q, setQ] = useState(''), [open, setOpen] = useState<Cust | null>(null)
  const data = useQuery({ queryKey: ['admin', 'customers'], queryFn: async () => {
    const [profiles, roles, bookings] = await Promise.all([store.list('profiles'), store.list('user_roles'), store.list('bookings')])
    const staff = new Set(roles.map((r) => r.user_id)); const map = new Map<string, Cust>()
    for (const p of profiles) if (!staff.has(p.id)) map.set(p.email.toLowerCase(), { id: p.id, name: p.full_name ?? p.email, email: p.email, phone: p.phone, registered: true, bookings: 0, spend: 0, last: null })
    for (const b of bookings) { const k = b.guest_email.toLowerCase(); const c = map.get(k) ?? { id: k, name: b.guest_name, email: b.guest_email, phone: b.guest_phone, registered: false, bookings: 0, spend: 0, last: null }; c.bookings++; c.spend += b.amount_paid_minor - b.amount_refunded_minor; c.last = !c.last || b.created_at > c.last ? b.created_at : c.last; map.set(k, c) }
    return { customers: [...map.values()].sort((a, b) => b.spend - a.spend), bookings }
  } })
  const rows = (data.data?.customers ?? []).filter((c) => !q || `${c.name} ${c.email}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <div><AdminHeader title="Customers" intro="Registered accounts and guest-checkout customers, combined by email." />
      <div className="mb-5 max-w-sm"><TextField label="Search customers" hideLabel placeholder="Name or email" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {data.isLoading ? <Skeleton className="h-64" /> : <DataTable<Cust & { id: string }> rows={rows} caption="Customers" onRow={setOpen} cols={[{ key: 'n', header: 'Customer', cell: (c) => <><span className="font-medium">{c.name}</span><br /><span className="text-xs text-muted">{c.email}</span></> }, { key: 't', header: 'Type', cell: (c) => <StatusBadge status={c.registered ? 'active' : 'draft'} /> }, { key: 'b', header: 'Bookings', cell: (c) => c.bookings }, { key: 's', header: 'Net paid', align: 'right', cell: (c) => money(c.spend) }, { key: 'l', header: 'Last booking', cell: (c) => fmtDate(c.last) }]} />}
      <Modal open={!!open} onClose={() => setOpen(null)} title="Customer">{open && <div className="grid gap-4 text-sm"><h2 className="font-serif text-3xl">{open.name}</h2><p>{open.email} · {open.phone ?? 'no phone'}</p><ul>{data.data?.bookings.filter((b) => b.guest_email.toLowerCase() === open.email.toLowerCase()).map((b) => <li key={b.id} className="flex justify-between border-b border-line py-2"><span className="font-mono">{b.reference}</span><span>{fmtDate(b.start_date)}</span><StatusBadge status={b.status} /><span className="tabular-nums">{money(b.total_minor, b.currency)}</span></li>)}</ul></div>}</Modal>
    </div>
  )
}
