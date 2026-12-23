// DEMO authentication: accounts live in localStorage. NOT secure — only for exploring the UI without a backend.
import { DEMO_ACCOUNTS } from '@/data/demoOps'
import { permissionsFor } from '@shared/permissions.ts'
import { store } from '../store'
import type { AuthService, AuthSnapshot } from './types'
import type { AppRole } from '@shared/types.ts'

const SESSION_KEY = 'ft-demo-session'
const USERS_KEY = 'ft-demo-users'
const subs = new Set<() => void>()
const notify = () => subs.forEach((cb) => cb())

interface StoredUser { id: string; email: string; password: string; full_name: string }
function extraUsers(): StoredUser[] {
  try { return JSON.parse(localStorage.getItem(USERS_KEY) ?? '[]') as StoredUser[] } catch { return [] }
}
function allUsers(): StoredUser[] {
  return [...DEMO_ACCOUNTS.map(({ id, email, password, full_name }) => ({ id, email, password, full_name })), ...extraUsers()]
}
export function currentDemoUserId(): string | null {
  try { return localStorage.getItem(SESSION_KEY) } catch { return null }
}

export const demoAuth: AuthService = {
  async getSnapshot(): Promise<AuthSnapshot> {
    const id = currentDemoUserId()
    const u = id ? allUsers().find((x) => x.id === id) : null
    if (!u) return { user: null, profile: null, roles: [], permissions: [] }
    const roleRows = await store.list('user_roles', { filters: [{ col: 'user_id', op: 'eq', value: u.id }] })
    const roles = roleRows.map((r) => r.role as AppRole)
    const profile = await store.get('profiles', u.id)
    return { user: { id: u.id, email: u.email }, profile, roles, permissions: [...permissionsFor(roles)] }
  },
  async signIn(email, password) {
    const u = allUsers().find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
    if (!u || u.password !== password) throw new Error('Incorrect email or password.')
    localStorage.setItem(SESSION_KEY, u.id)
    notify()
  },
  async signUp({ email, password, fullName, phone }) {
    if (allUsers().some((x) => x.email.toLowerCase() === email.trim().toLowerCase())) throw new Error('An account with that email already exists.')
    const id = crypto.randomUUID()
    localStorage.setItem(USERS_KEY, JSON.stringify([...extraUsers(), { id, email: email.trim(), password, full_name: fullName }]))
    const now = new Date().toISOString()
    await store.insert('profiles', { id, email: email.trim(), full_name: fullName, phone: phone ?? null, country: null, avatar_path: null, marketing_opt_in: false, created_at: now, updated_at: now })
    localStorage.setItem(SESSION_KEY, id)
    notify()
    return { needsEmailConfirmation: false }
  },
  async signOut() { localStorage.removeItem(SESSION_KEY); notify() },
  async sendPasswordReset(email) {
    if (!allUsers().some((x) => x.email.toLowerCase() === email.trim().toLowerCase())) return // never reveal whether an account exists
  },
  async updatePassword(newPassword) {
    const id = currentDemoUserId()
    if (!id) throw new Error('Not signed in.')
    if (DEMO_ACCOUNTS.some((a) => a.id === id)) throw new Error('Built-in demo accounts cannot change their password.')
    localStorage.setItem(USERS_KEY, JSON.stringify(extraUsers().map((u) => (u.id === id ? { ...u, password: newPassword } : u))))
  },
  async updateProfile(patch) {
    const id = currentDemoUserId()
    if (!id) throw new Error('Not signed in.')
    return store.update('profiles', id, patch)
  },
  onChange(cb) { subs.add(cb); return () => { subs.delete(cb) } },
}
