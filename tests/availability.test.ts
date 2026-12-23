import { describe, it, expect } from 'vitest'
import { allocateUnits, freeUnits, holdIsLive, nightlyAvailability, canReserve } from '@shared/availability.ts'
const units = [1, 2].map((n) => ({ id: `u${n}`, accommodation_id: 'a', status: 'active' as const }))
const now = new Date('2030-01-01T00:00:00Z')
describe('availability', () => {
  it('detects overlaps using half-open ranges (same-day turnover allowed)', () => {
    const holds = [{ unit_id: 'u1', start_date: '2030-02-01', end_date: '2030-02-05', status: 'converted' as const, expires_at: null }]
    expect(freeUnits(units, 'a', '2030-02-03', '2030-02-06', holds, [], now).map((u) => u.id)).toEqual(['u2'])
    expect(freeUnits(units, 'a', '2030-02-05', '2030-02-07', holds, [], now)).toHaveLength(2)
    expect(freeUnits(units, 'a', '2030-01-30', '2030-02-01', holds, [], now)).toHaveLength(2)
  })
  it('ignores expired active holds but honours live ones', () => {
    const live = { unit_id: 'u1', start_date: '2030-02-01', end_date: '2030-02-05', status: 'active' as const, expires_at: '2030-01-01T00:10:00Z' }
    expect(holdIsLive(live, now)).toBe(true)
    expect(holdIsLive(live, new Date('2030-01-01T00:11:00Z'))).toBe(false)
    expect(freeUnits(units, 'a', '2030-02-02', '2030-02-03', [live], [], new Date('2030-01-01T00:11:00Z'))).toHaveLength(2)
  })
  it('respects maintenance blocks and unit status', () => {
    const blocks = [{ unit_id: 'u2', start_date: '2030-02-02', end_date: '2030-02-04' }]
    expect(freeUnits(units, 'a', '2030-02-03', '2030-02-04', [], blocks, now).map((u) => u.id)).toEqual(['u1'])
    expect(freeUnits([{ ...units[0], status: 'maintenance' }], 'a', '2030-02-03', '2030-02-04', [], [], now)).toHaveLength(0)
  })
  it('allocates rooms deterministically and refuses when short', () => {
    expect(allocateUnits(units, 2)?.map((u) => u.id)).toEqual(['u1', 'u2'])
    expect(allocateUnits(units, 3)).toBeNull()
  })
  it('builds a nightly calendar', () => {
    const holds = [{ unit_id: 'u1', start_date: '2030-02-02', end_date: '2030-02-03', status: 'converted' as const, expires_at: null }]
    expect(nightlyAvailability(units, 'a', '2030-02-01', '2030-02-04', holds, [], now)).toEqual({ '2030-02-01': 2, '2030-02-02': 1, '2030-02-03': 2 })
  })
  it('guards capacity', () => {
    expect(canReserve(10, 8, 2)).toBe(true)
    expect(canReserve(10, 8, 3)).toBe(false)
    expect(canReserve(10, 0, 0)).toBe(false)
  })
})
