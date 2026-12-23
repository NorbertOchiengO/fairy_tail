import { describe, expect, it } from 'vitest'
import { depthAt, frameBox, pullPerFrame, settle, DEPTH_TABLE } from '../src/lib/momentsMath'

describe('moments depth table', () => {
  it('returns table rows exactly at integer offsets', () => {
    for (const row of DEPTH_TABLE) expect(depthAt(row.d)).toEqual(row)
  })
  it('interpolates linearly between rows', () => {
    const r = depthAt(0.5)
    expect(r.x).toBeCloseTo((0.744 + 0.496) / 2)
    expect(r.blur).toBeCloseTo(0.75)
    expect(r.h).toBeCloseTo((0.832 + 0.574) / 2)
  })
  it('clamps outside -1..5', () => {
    expect(depthAt(-9)).toEqual(depthAt(-1))
    expect(depthAt(40)).toEqual(depthAt(5))
  })
  it('frame width is 0.75 of height, sits on the floor line, front frame is on top', () => {
    const f = frameBox(2, 2, 1000, 800)
    expect(f.w).toBeCloseTo(f.h * 0.75)
    expect(f.y + f.h).toBeCloseTo(0.89 * 800)
    expect(f.z).toBe(100)
    expect(frameBox(3, 2, 1000, 800).z).toBe(90)
  })
  it('depth only ever shrinks, blurs and fades going back', () => {
    let prev = depthAt(0)
    for (let d = 0.25; d <= 5; d += 0.25) { const r = depthAt(d); expect(r.h).toBeLessThan(prev.h); expect(r.blur).toBeGreaterThanOrEqual(prev.blur); expect(r.opacity).toBeLessThanOrEqual(prev.opacity); prev = r }
  })
  it('shrinks far frames only when asked', () => {
    expect(frameBox(4, 0, 1000, 800, { shrinkFar: 0.94 }).h).toBeCloseTo(frameBox(4, 0, 1000, 800).h * 0.94)
    expect(frameBox(1, 0, 1000, 800, { shrinkFar: 0.94 }).h).toBeCloseTo(frameBox(1, 0, 1000, 800).h)
  })
  it('phone layout re-anchors the front frame and scales heights', () => {
    const f = frameBox(0, 0, 358, 560, { xAnchor: 0.585, xScale: 0.95, hScale: 0.85 })
    expect(f.x + f.w / 2).toBeCloseTo(0.585 * 358)
    expect(f.h).toBeCloseTo(0.832 * 560 * 0.85)
    expect(f.x + f.w).toBeLessThanOrEqual(358 + 8)
  })
  it('settles to a valid index and sizes the pull', () => {
    expect(settle(2.6, 6)).toBe(3)
    expect(settle(-0.4, 6)).toBe(0)
    expect(settle(9, 6)).toBe(5)
    expect(pullPerFrame(500)).toBe(150)
    expect(pullPerFrame(1000)).toBe(200)
  })
})
