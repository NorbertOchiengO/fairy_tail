import { Link, Outlet } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { Logo, ThemeToggle } from '@/components/layout/Brand'
import { DemoBanner } from '@/components/layout/DemoBanner'

export function BookingLayout() {
  return (
    <div className="min-h-screen bg-sand">
      <a href="#main" className="skip-link">Skip to content</a>
      <header className="border-b border-line bg-background"><div className="mx-auto flex h-[68px] max-w-[1200px] items-center justify-between px-5 sm:px-8">
        <Logo /><div className="flex items-center gap-4 text-sm text-muted"><span className="hidden items-center gap-1.5 sm:flex"><Lock className="size-4" aria-hidden />Server-verified pricing</span><Link to="/contact" className="hover:text-foreground">Need help?</Link><ThemeToggle /></div></div></header>
      <DemoBanner />
      <main id="main" tabIndex={-1} className="mx-auto max-w-[1200px] px-5 py-10 outline-none sm:px-8"><Outlet /></main>
    </div>
  )
}
