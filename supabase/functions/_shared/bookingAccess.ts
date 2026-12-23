// Who may see / act on a booking: the owner (JWT), booking staff, or a guest holding the one-time access token.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { evaluateCancellation } from './cancellation.ts'
import { sha256Hex, timingSafeEqual } from './crypto.ts'
import { getCaller, hasPermission } from './clients.ts'
import { HttpError } from './http.ts'

export async function loadAuthorisedBooking(db: SupabaseClient, req: Request, reference: string, accessToken?: string | null) {
  await db.rpc('expire_inventory_holds')
  const { data: b } = await db.from('bookings').select('*').eq('reference', reference.trim().toUpperCase()).maybeSingle()
  if (!b) return null
  const caller = await getCaller(req)
  let ok = false
  let staff = false
  if (caller && b.user_id === caller.id) ok = true
  if (!ok && caller && (await hasPermission(req, 'bookings.read'))) { ok = true; staff = true }
  if (!ok && accessToken && b.access_token_hash) ok = timingSafeEqual(await sha256Hex(accessToken), b.access_token_hash)
  if (!ok) return null // indistinguishable from "not found"
  return { booking: b as Record<string, unknown> & { id: string; user_id: string | null; status: string; total_minor: number; amount_paid_minor: number; amount_refunded_minor: number; start_date: string | null; category: string; reference: string; currency: string; guest_email: string; guest_name: string; deposit_minor: number }, caller, staff }
}
export const publicBooking = <T extends Record<string, unknown>>(b: T): Omit<T, 'access_token_hash'> => {
  const { access_token_hash: _h, ...rest } = b
  return rest
}
export function startTimestamp(b: { start_date: string | null; category: string }): string {
  return `${b.start_date ?? new Date().toISOString().slice(0, 10)}T${b.category === 'accommodation' ? '14:00' : '00:00'}:00.000Z`
}
export async function policyForBooking(db: SupabaseClient, items: { accommodation_id: string | null; experience_id: string | null; package_id: string | null }[]) {
  const it = items[0]
  if (!it) return null
  const [table, id] = it.accommodation_id ? ['accommodations', it.accommodation_id] : it.experience_id ? ['experiences', it.experience_id] : it.package_id ? ['packages', it.package_id] : [null, null]
  if (!table) return null
  const { data: src } = await db.from(table).select('cancellation_policy_id').eq('id', id).maybeSingle()
  if (!src?.cancellation_policy_id) return null
  const { data: policy } = await db.from('cancellation_policies').select('*').eq('id', src.cancellation_policy_id).maybeSingle()
  return policy
}
export async function refundFor(db: SupabaseClient, b: Parameters<typeof startTimestamp>[0] & { amount_paid_minor: number; amount_refunded_minor: number }, items: { accommodation_id: string | null; experience_id: string | null; package_id: string | null }[]) {
  const policy = await policyForBooking(db, items)
  const paid = b.amount_paid_minor - b.amount_refunded_minor
  return { policy, refundMinor: policy && paid > 0 ? evaluateCancellation(policy.rules, startTimestamp(b), paid).refundMinor : 0 }
}
export function must<T>(v: T | null | undefined, msg = 'Booking not found.'): T {
  if (v == null) throw new HttpError('not_found', msg)
  return v
}
