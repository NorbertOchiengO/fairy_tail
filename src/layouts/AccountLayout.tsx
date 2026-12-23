import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { CalendarDays, CreditCard, Heart, LayoutDashboard, LogOut, ShieldCheck, UserRound } from 'lucide-react'
import { Navbar } from '@/components/layout/Navbar'
import { Container } from '@/components/ui/Layout'
import { useAuth } from '@/app/AuthProvider'
import { authService } from '@/services/auth'
import { cn } from '@/lib/cn'
import { useSeo } from '@/hooks/useSeo'

const items = [
  { to: '/account', label: 'Overview', icon: LayoutDashboard, end: true }, { to: '/account/bookings', label: 'Bookings', icon: CalendarDays }, { to: '/account/payments', label: 'Payments', icon: CreditCard },
  { to: '/account/favourites', label: 'Favourites', icon: Heart }, { to: '/account/profile', label: 'Profile', icon: UserRound },
]
export function AccountLayout() {
  const { profile, user, isStaff } = useAuth()
  const nav = useNavigate()
  useSeo({ title: 'My account', noindex: true })
  return (
    <>
      <Navbar />
      <main id="main" tabIndex={-1} className="min-h-screen bg-sand pb-20 pt-[72px] outline-none">
        <Container className="pt-10">
          <p className="eyebrow">Your account</p>
          <p className="h2 mt-2">Welcome, {profile?.full_name?.split(' ')[0] ?? user?.email}</p>
          <div className="mt-10 grid gap-8 lg:grid-cols-[240px_1fr]">
            <nav aria-label="Account" className="flex gap-1 overflow-x-auto lg:flex-col">
              {items.map((i) => (
                <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => cn('flex shrink-0 items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors', isActive ? 'bg-midnight text-ivory-soft dark:bg-ivory dark:text-midnight' : 'text-muted hover:bg-foreground/5 hover:text-foreground')}>
                  <i.icon className="size-4" aria-hidden />{i.label}</NavLink>))}
              {isStaff && <NavLink to="/admin" className="flex shrink-0 items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-accent hover:bg-foreground/5"><ShieldCheck className="size-4" aria-hidden />Admin</NavLink>}
              <button onClick={async () => { await authService.signOut(); nav('/') }} className="flex shrink-0 items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-medium text-muted hover:bg-foreground/5 hover:text-foreground"><LogOut className="size-4" aria-hidden />Sign out</button>
            </nav>
            <div className="min-w-0"><Outlet /></div>
          </div>
        </Container>
      </main>
    </>
  )
}
