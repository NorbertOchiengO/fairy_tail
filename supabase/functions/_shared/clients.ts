import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { HttpError } from './http.ts'
import type { Permission } from './types.ts'

const url = () => Deno.env.get('SUPABASE_URL')!
let _admin: SupabaseClient | null = null

/** Service-role client. Bypasses RLS — only use after authorising the caller yourself. */
export function adminClient(): SupabaseClient {
  return (_admin ??= createClient(url(), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } }))
}
/** Client that acts AS the caller (their JWT), so RLS and has_permission() apply. */
export function callerClient(req: Request): SupabaseClient {
  return createClient(url(), Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export interface Caller { id: string; email: string }
/** Verified user from the Authorization header, or null for anonymous/anon-key callers. */
export async function getCaller(req: Request): Promise<Caller | null> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return null
  const { data, error } = await adminClient().auth.getUser(token)
  if (error || !data.user) return null
  return { id: data.user.id, email: data.user.email ?? '' }
}
export async function requireCaller(req: Request): Promise<Caller> {
  const c = await getCaller(req)
  if (!c) throw new HttpError('unauthenticated', 'Please sign in.')
  return c
}
/** Server-side permission check using the DB (has_permission reads user_roles + role_permissions as the caller). */
export async function hasPermission(req: Request, perm: Permission): Promise<boolean> {
  const { data, error } = await callerClient(req).rpc('has_permission', { p: perm })
  return !error && data === true
}
export async function requirePermission(req: Request, ...anyOf: Permission[]): Promise<Caller> {
  const caller = await requireCaller(req)
  for (const p of anyOf) if (await hasPermission(req, p)) return caller
  throw new HttpError('forbidden', 'You do not have permission to do that.')
}
export async function audit(db: SupabaseClient, actor: string | null, action: string, entity: string, entityId: string | null, diff: unknown = null) {
  await db.from('audit_logs').insert({ actor_id: actor, action, entity, entity_id: entityId, diff })
}
