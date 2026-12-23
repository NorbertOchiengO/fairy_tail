import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { BarChart3, BedDouble, CalendarCheck, Compass, CreditCard, FileText, Gift, Globe, LayoutDashboard, LogOut, Menu, PartyPopper, Settings, ShieldCheck, Tag, Users, UtensilsCrossed, Package } from 'lucide-react'
import type { Permission } from '@shared/types.ts'
import { ROLE_LABEL } from '@shared/permissions.ts'
import { Logo, ThemeToggle } from '@/components/layout/Brand'
import { Modal } from '@/components/ui/Modal'
import { useAuth } from '@/app/AuthProvider'
import { authService } from '@/services/auth'
import { cn } from '@/lib/cn'
import { useSeo } from '@/hooks/useSeo'

const NAV: { to: string; label: string; icon: typeof Users; perm: Permission | null; end?: boolean }[] = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, perm: null, end: true },
  { to: '/admin/bookings', label: 'Bookings', icon: CalendarCheck, perm: 'bookings.read' },
  { to: '/admin/accommodation', label: 'Accommodation', icon: BedDouble, perm: 'catalogue.write' },
  { to: '/admin/experiences', label: 'Experiences', icon: Compass, perm: 'catalogue.write' },
  { to: '/admin/packages', label: 'Packages', icon: Package, perm: 'catalogue.write' },
  { to: '/admin/events', label: 'Events', icon: PartyPopper, perm: 'enquiries.manage' },
  { to: '/admin/dining', label: 'Dining', icon: UtensilsCrossed, perm: 'enquiries.manage' },
  { to: '/admin/customers', label: 'Customers', icon: Users, perm: 'customers.read' },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard, perm: 'payments.read' },
  { to: '/admin/promotions', label: 'Promotions', icon: Tag, perm: 'promotions.manage' },
  { to: '/admin/content', label: 'Content', icon: FileText, perm: 'content.write' },
  { to: '/admin/reports', label: 'Reports', icon: BarChart3, perm: 'reports.read' },
  { to: '/admin/staff', label: 'Staff', icon: ShieldCheck, perm: 'staff.manage' },
  { to: '/admin/settings', label: 'Settings', icon: Settings, perm: 'settings.manage' },
]

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const { can } = useAuth()
  return (
    <nav aria-label="Admin" className="flex flex-col gap-0.5 px-3">
      {NAV.filter((n) => !n.perm || can(n.perm)).map((n) => (
        <NavLink key={n.to} to={n.to} end={n.end} onClick={onNavigate} className={({ isActive }) => cn('flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors', isActive ? 'bg-champagne text-midnight' : 'text-ivory/75 hover:bg-white/8 hover:text-ivory')}>
          <n.icon className="size-4" aria-hidden />{n.label}</NavLink>))}
    </nav>
  )
}
/** UI-level route guard. Real enforcement is RLS + Edge Functions; this only avoids showing screens that would fail. */
function Gate() {
  const { can } = useAuth()
  const { pathname } = useLocation()
  const item = [...NAV].reverse().find((n) => (n.end ? pathname === n.to : pathname === n.to || pathname.startsWith(n.to + '/')))
  if (item?.perm && !can(item.perm)) return <div role="alert" className="mx-auto max-w-md py-20 text-center"><h1 className="font-serif text-4xl">No access</h1><p className="mt-3 text-sm text-muted">Your role doesn’t include {item.label.toLowerCase()}. Ask a Super Administrator if you need it.</p><Link to="/admin" className="mt-6 inline-block underline">Back to overview</Link></div>
  return <Outlet />
}
export function AdminLayout() {
  const { profile, roles, user } = useAuth()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  useSeo({ title: 'Admin', noindex: true })
  return (
    <div className="min-h-screen bg-sand lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="on-midnight sticky top-0 hidden h-screen flex-col overflow-y-auto py-6 lg:flex">
        <div className="px-6 pb-6"><Logo to="/admin" /><p className="mt-2 text-[11px] uppercase tracking-[0.2em] text-ivory/50">Administration</p></div>
        <SideNav />
        <div className="mt-auto px-6 pt-6 text-xs text-ivory/60"><Link to="/" className="inline-flex items-center gap-2 hover:text-champagne"><Globe className="size-3.5" aria-hidden />View website</Link></div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-background px-4 sm:px-8">
          <button onClick={() => setOpen(true)} aria-label="Open admin menu" className="grid size-10 place-items-center rounded-lg hover:bg-foreground/8 lg:hidden"><Menu className="size-5" aria-hidden /></button>
          <div className="hidden min-w-0 text-sm text-muted sm:block"><span className="font-medium text-foreground">{profile?.full_name ?? user?.email}</span> · {roles.map((r) => ROLE_LABEL[r]).join(', ')}</div>
          <div className="flex items-center gap-1"><Gift className="hidden" /><ThemeToggle />
            <button onClick={async () => { await authService.signOut(); nav('/login') }} className="inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm hover:bg-foreground/8"><LogOut className="size-4" aria-hidden />Sign out</button></div>
        </header>
        <main id="main" tabIndex={-1} className="p-4 outline-none sm:p-8"><Gate /></main>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Admin menu" side="left">
        <div className="on-midnight flex h-full flex-col overflow-y-auto py-6"><div className="px-6 pb-6"><Logo to="/admin" /></div><SideNav onNavigate={() => setOpen(false)} /></div>
      </Modal>
    </div>
  )
}
