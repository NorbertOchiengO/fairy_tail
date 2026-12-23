import { formatMoney } from '@shared/money.ts'
export { formatMoney }
export const money = (minor: number | null | undefined, currency = 'KES') => (minor == null ? '—' : formatMoney(minor, currency))
const LOCALE = 'en-KE'
export function fmtDate(iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!iso) return '—'
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso)
  return new Intl.DateTimeFormat(LOCALE, { timeZone: iso.length === 10 ? 'UTC' : undefined, ...opts }).format(d)
}
export const fmtDateLong = (iso: string) => fmtDate(iso, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
export const fmtTime = (iso: string) => new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso))
export function fmtDuration(mins: number) {
  if (mins < 60) return `${mins} min`
  const h = Math.floor(mins / 60), m = mins % 60
  return m ? `${h} h ${m} min` : `${h} hour${h > 1 ? 's' : ''}`
}
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
export const titleCase = (s: string) => s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
export const PACKAGE_TYPE_LABEL: Record<string, string> = { weekend_getaway: 'Weekend getaway', romantic_escape: 'Romantic escape', family_vacation: 'Family vacation', honeymoon: 'Honeymoon', adventure: 'Adventure', group_retreat: 'Group retreat', corporate: 'Corporate', custom: 'Custom itinerary' }
export const EVENT_TYPE_LABEL: Record<string, string> = { wedding: 'Wedding', birthday: 'Birthday', anniversary: 'Anniversary', corporate_retreat: 'Corporate retreat', conference: 'Conference', private_celebration: 'Private celebration' }
export const BOOKING_STATUS_LABEL: Record<string, string> = { pending: 'Pending', awaiting_payment: 'Awaiting payment', confirmed: 'Confirmed', partially_paid: 'Partially paid', completed: 'Completed', cancelled: 'Cancelled', expired: 'Expired', refund_pending: 'Refund pending', refunded: 'Refunded' }
export const PAYMENT_STATUS_LABEL: Record<string, string> = { unpaid: 'Unpaid', pending: 'Pending', partially_paid: 'Partially paid', paid: 'Paid', failed: 'Failed', refunded: 'Refunded', partially_refunded: 'Partially refunded' }
