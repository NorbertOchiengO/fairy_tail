// Calendar-date helpers working on 'YYYY-MM-DD' strings in UTC (no timezone drift).

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/

export function isISODate(s: unknown): s is string {
  if (typeof s !== 'string' || !ISO_RE.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && toISODate(d) === s
}

export function parseISODate(s: string): Date {
  return new Date(`${s}T00:00:00Z`)
}

export function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function addDays(s: string, n: number): string {
  const d = parseISODate(s)
  d.setUTCDate(d.getUTCDate() + n)
  return toISODate(d)
}

/** Number of nights between check-in (inclusive) and check-out (exclusive). */
export function nightsBetween(checkIn: string, checkOut: string): number {
  return Math.round((parseISODate(checkOut).getTime() - parseISODate(checkIn).getTime()) / 86_400_000)
}

/** Each occupied night: [checkIn, checkOut). */
export function eachNight(checkIn: string, checkOut: string): string[] {
  const out: string[] = []
  const n = nightsBetween(checkIn, checkOut)
  for (let i = 0; i < n; i++) out.push(addDays(checkIn, i))
  return out
}

export function dayOfWeek(s: string): number {
  return parseISODate(s).getUTCDay()
}

/** Half-open range overlap: [aStart, aEnd) vs [bStart, bEnd). */
export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && bStart < aEnd
}

export function daysBetween(from: string, to: string): number {
  return nightsBetween(from, to)
}

export function today(now: Date = new Date()): string {
  return toISODate(now)
}
