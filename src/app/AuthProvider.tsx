import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AppRole, Permission } from '@shared/types.ts'
import { authService, type AuthSnapshot } from '@/services/auth'

interface AuthCtx extends AuthSnapshot {
  loading: boolean
  isStaff: boolean
  can: (p: Permission) => boolean
  refresh: () => Promise<void>
}
const empty: AuthSnapshot = { user: null, profile: null, roles: [], permissions: [] }
const Ctx = createContext<AuthCtx>({ ...empty, loading: true, isStaff: false, can: () => false, refresh: async () => undefined })
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [snap, setSnap] = useState<AuthSnapshot>(empty)
  const [loading, setLoading] = useState(true)
  const refresh = useCallback(async () => {
    try { setSnap(await authService.getSnapshot()) } catch { setSnap(empty) } finally { setLoading(false) }
  }, [])
  useEffect(() => { void refresh(); return authService.onChange(() => void refresh()) }, [refresh])
  const value = useMemo<AuthCtx>(() => ({
    ...snap, loading, refresh, isStaff: snap.roles.length > 0,
    // UI convenience ONLY. Real enforcement is server-side (RLS + Edge Functions).
    can: (p) => snap.permissions.includes(p),
  }), [snap, loading, refresh])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
export type { AppRole }
