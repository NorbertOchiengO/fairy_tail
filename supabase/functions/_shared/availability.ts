// Pure availability logic. The database is the source of truth and enforces the same rules with row
// locks + an exclusion constraint (see migrations). This module powers the demo backend, the UI
// calendar and unit tests, and mirrors the SQL semantics exactly: ranges are half-open [start, end).
import { addDays, eachNight, rangesOverlap } from './dates.ts'

export interface UnitLite {
  id: string
  accommodation_id: string
  status: 'active' | 'maintenance' | 'retired'
}
export interface DateRangeBlock {
  unit_id: string
  start_date: string
  end_date: string // exclusive
}
export interface HoldLite {
  unit_id: string
  start_date: string
  end_date: string // exclusive
  status: 'active' | 'converted' | 'expired' | 'released'
  expires_at: string | null
}

/** A hold blocks inventory if converted, or active and not yet expired. */
export function holdIsLive(h: HoldLite, now: Date = new Date()): boolean {
  if (h.status === 'converted') return true
  if (h.status !== 'active') return false
  return h.expires_at == null || new Date(h.expires_at).getTime() > now.getTime()
}

export function unitIsFree(
  unit: UnitLite,
  start: string,
  end: string,
  holds: HoldLite[],
  blocks: DateRangeBlock[],
  now: Date = new Date(),
): boolean {
  if (unit.status !== 'active') return false
  if (blocks.some((b) => b.unit_id === unit.id && rangesOverlap(start, end, b.start_date, b.end_date))) return false
  return !holds.some((h) => h.unit_id === unit.id && holdIsLive(h, now) && rangesOverlap(start, end, h.start_date, h.end_date))
}

export function freeUnits(
  units: UnitLite[],
  accommodationId: string,
  start: string,
  end: string,
  holds: HoldLite[],
  blocks: DateRangeBlock[],
  now: Date = new Date(),
): UnitLite[] {
  return units
    .filter((u) => u.accommodation_id === accommodationId)
    .filter((u) => unitIsFree(u, start, end, holds, blocks, now))
}

/** Pick `rooms` units (deterministic: by id). Returns null if not enough are free. */
export function allocateUnits(free: UnitLite[], rooms: number): UnitLite[] | null {
  if (free.length < rooms) return null
  return [...free].sort((a, b) => a.id.localeCompare(b.id)).slice(0, rooms)
}

/** Per-night count of free units: drives the availability calendar. */
export function nightlyAvailability(
  units: UnitLite[],
  accommodationId: string,
  from: string,
  to: string, // exclusive
  holds: HoldLite[],
  blocks: DateRangeBlock[],
  now: Date = new Date(),
): Record<string, number> {
  const out: Record<string, number> = {}
  for (const night of eachNight(from, to)) {
    out[night] = freeUnits(units, accommodationId, night, addDays(night, 1), holds, blocks, now).length
  }
  return out
}

export function remainingCapacity(capacity: number, reserved: number): number {
  return Math.max(0, capacity - reserved)
}

export function canReserve(capacity: number, reserved: number, requested: number): boolean {
  return requested >= 1 && reserved + requested <= capacity
}
