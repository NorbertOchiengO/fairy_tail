import type { Booking, Payment, Refund } from '@/types/db'
/** Pure, DB-derived analytics used by the dashboard and reports. Revenue = succeeded payments minus completed refunds. */
const month = (iso: string) => iso.slice(0, 7)
export function lastMonths(n: number, now = new Date()): string[] {
  const out: string[] = []
  for (let i = n - 1; i >= 0; i--) { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)); out.push(d.toISOString().slice(0, 7)) }
  return out
}
export function revenueByMonth(payments: Payment[], refunds: Refund[], months: string[]) {
  return months.map((m) => ({ label: m.slice(5), month: m, value: payments.filter((p) => p.status === 'succeeded' && month(p.paid_at ?? p.created_at) === m).reduce((s, p) => s + p.amount_minor, 0) - refunds.filter((r) => r.status === 'completed' && month(r.processed_at ?? r.created_at) === m).reduce((s, r) => s + r.amount_minor, 0) }))
}
export const bookingsByMonth = (bookings: Booking[], months: string[]) => months.map((m) => ({ label: m.slice(5), month: m, value: bookings.filter((b) => month(b.created_at) === m && !['expired'].includes(b.status)).length }))
export const byCategory = (bookings: Booking[]) => (['accommodation', 'experience', 'package'] as const).map((c) => { const rows = bookings.filter((b) => b.category === c && ['confirmed', 'partially_paid', 'completed'].includes(b.status)); return { category: c, count: rows.length, value: rows.reduce((s, b) => s + b.total_minor, 0) } })
export const byStatus = (bookings: Booking[]) => Object.entries(bookings.reduce<Record<string, number>>((a, b) => ((a[b.status] = (a[b.status] ?? 0) + 1), a), {})).map(([status, count]) => ({ status, count }))
/** Occupancy = booked unit-nights / available unit-nights over [from,to). */
export function occupancy(items: { unit_id: string | null; start_date: string | null; end_date: string | null; booking_id: string }[], liveBookingIds: Set<string>, unitCount: number, from: string, to: string) {
  const day = 86_400_000; const f = Date.parse(from), t = Date.parse(to); const span = Math.max(1, Math.round((t - f) / day)); let nights = 0
  for (const i of items) { if (!i.unit_id || !i.start_date || !i.end_date || !liveBookingIds.has(i.booking_id)) continue; const s = Math.max(f, Date.parse(i.start_date)), e = Math.min(t, Date.parse(i.end_date)); if (e > s) nights += Math.round((e - s) / day) }
  return unitCount ? Math.min(1, nights / (unitCount * span)) : 0
}
