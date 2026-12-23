import { Outlet, useLocation } from 'react-router-dom'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { DemoBanner } from '@/components/layout/DemoBanner'

export function PublicLayout() {
  const { pathname } = useLocation()
  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <Navbar />
      <main id="main" tabIndex={-1} className={`outline-none ${pathname === '/' ? '' : 'pt-[72px]'}`}>
        {pathname !== '/' && <DemoBanner />}
        <Outlet />
      </main>
      <Footer />
    </>
  )
}
