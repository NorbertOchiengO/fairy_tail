import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { canReserve, freeUnits, remainingCapacity } from './availability.ts'
import type { QuoteRequest } from './types.ts'

/** Non-authoritative availability read (the booking RPC re-checks under row locks). */
export async function checkAvailability(db: SupabaseClient, req: QuoteRequest): Promise<{ available: boolean; reason?: string; remaining?: number }> {
  await db.rpc('expire_inventory_holds')
  if (req.category === 'accommodation') {
    const [{ data: units }, { data: holds }, { data: blocks }] = await Promise.all([
      db.from('accommodation_units').select('id, accommodation_id, status').eq('accommodation_id', req.accommodationId),
      db.from('inventory_holds').select('unit_id, start_date, end_date, status, expires_at').eq('kind', 'unit').in('status', ['active', 'converted']),
      db.from('unit_blocks').select('unit_id, start_date, end_date'),
    ])
    const free = freeUnits(units ?? [], req.accommodationId, req.checkIn, req.checkOut, holds ?? [], blocks ?? [])
    return free.length >= req.rooms ? { available: true, remaining: free.length } : { available: false, remaining: free.length, reason: free.length ? `Only ${free.length} room(s) are free on those dates.` : 'Sorry, nothing is available on those dates.' }
  }
  const people = req.adults + req.children
  if (req.category === 'experience') {
    const { data: s } = await db.from('experience_sessions').select('capacity, reserved_count, status').eq('id', req.sessionId).maybeSingle()
    if (!s || s.status !== 'open') return { available: false, reason: 'That session is not available.' }
    const rem = remainingCapacity(s.capacity, s.reserved_count)
    return canReserve(s.capacity, s.reserved_count, people) ? { available: true, remaining: rem } : { available: false, remaining: rem, reason: rem ? `Only ${rem} space(s) left in this session.` : 'This session is fully booked.' }
  }
  const { data: d } = await db.from('package_departures').select('seats_total, seats_reserved, status').eq('id', req.departureId).maybeSingle()
  if (!d || d.status !== 'open') return { available: false, reason: 'That departure is not available.' }
  const rem = remainingCapacity(d.seats_total, d.seats_reserved)
  return canReserve(d.seats_total, d.seats_reserved, people) ? { available: true, remaining: rem } : { available: false, remaining: rem, reason: rem ? `Only ${rem} seat(s) left on this departure.` : 'This departure is sold out.' }
}
