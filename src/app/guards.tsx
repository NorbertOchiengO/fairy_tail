import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { PageLoader } from '@/components/ui'
import { useAuth } from './AuthProvider'

export function RequireAuth() {
  const { user, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <PageLoader label="Checking your session" />
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />
  return <Outlet />
}
/** UI guard for the admin area. The data itself is protected by RLS / Edge Functions regardless of this check. */
export function RequireStaff() {
  const { user, isStaff, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <PageLoader label="Checking your session" />
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />
  if (!isStaff) return <Navigate to="/account" replace />
  return <Outlet />
}
