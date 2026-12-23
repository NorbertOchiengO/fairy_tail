import { permissionsFor } from '@shared/permissions.ts'
import type { AppRole } from '@shared/types.ts'
import { env } from '@/lib/env'
import { requireSupabase } from '@/lib/supabase'
import type { Profile } from '@/types/db'
import type { AuthService, AuthSnapshot } from './types'

export const supabaseAuth: AuthService = {
  async getSnapshot(): Promise<AuthSnapshot> {
    const sb = requireSupabase()
    const { data } = await sb.auth.getSession()
    const user = data.session?.user
    if (!user) return { user: null, profile: null, roles: [], permissions: [] }
    const [{ data: profile }, { data: roleRows }] = await Promise.all([
      sb.from('profiles').select('*').eq('id', user.id).maybeSingle(),
      sb.from('user_roles').select('role').eq('user_id', user.id),
    ])
    const roles = (roleRows ?? []).map((r) => r.role as AppRole)
    return { user: { id: user.id, email: user.email ?? '' }, profile: (profile as Profile | null) ?? null, roles, permissions: [...permissionsFor(roles)] }
  },
  async signIn(email, password) {
    const { error } = await requireSupabase().auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Incorrect email or password.' : error.message)
  },
  async signUp({ email, password, fullName, phone }) {
    const { data, error } = await requireSupabase().auth.signUp({
      email: email.trim(), password,
      options: { data: { full_name: fullName, phone: phone ?? null }, emailRedirectTo: `${env.siteUrl || window.location.origin}/account` },
    })
    if (error) throw new Error(error.message)
    return { needsEmailConfirmation: !data.session }
  },
  async signOut() { const { error } = await requireSupabase().auth.signOut(); if (error) throw new Error(error.message) },
  async sendPasswordReset(email) {
    const { error } = await requireSupabase().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${env.siteUrl || window.location.origin}/forgot-password?mode=reset` })
    if (error) throw new Error(error.message)
  },
  async updatePassword(newPassword) {
    const { error } = await requireSupabase().auth.updateUser({ password: newPassword })
    if (error) throw new Error(error.message)
  },
  async updateProfile(patch) {
    const sb = requireSupabase()
    const { data: sess } = await sb.auth.getSession()
    if (!sess.session) throw new Error('Not signed in.')
    const { data, error } = await sb.from('profiles').update(patch).eq('id', sess.session.user.id).select().single()
    if (error) throw new Error(error.message)
    return data as Profile
  },
  onChange(cb) {
    const { data } = requireSupabase().auth.onAuthStateChange(() => cb())
    return () => data.subscription.unsubscribe()
  },
}
