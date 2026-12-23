import { useCallback, useEffect, useState } from 'react'
import type { QuoteRequest } from '@shared/types.ts'

export interface BookingDraft {
  request: QuoteRequest
  title: string
  subtitle?: string
  image?: string
  backTo?: string
  guest?: { name: string; email: string; phone: string; special: string; payOption: 'deposit' | 'full' }
  /** Set once the server has created the booking and is holding inventory. */
  created?: { reference: string; accessToken: string | null; holdExpiresAt: string }
}
const KEY = 'ft-booking-draft'
const subs = new Set<() => void>()
export function readDraft(): BookingDraft | null {
  try { const raw = sessionStorage.getItem(KEY); return raw ? (JSON.parse(raw) as BookingDraft) : null } catch { return null }
}
export function writeDraft(d: BookingDraft | null) {
  try { if (d) sessionStorage.setItem(KEY, JSON.stringify(d)); else sessionStorage.removeItem(KEY) } catch { /* private mode */ }
  subs.forEach((f) => f())
}
export function useBookingDraft() {
  const [draft, setDraft] = useState<BookingDraft | null>(readDraft)
  useEffect(() => { const f = () => setDraft(readDraft()); subs.add(f); return () => { subs.delete(f) } }, [])
  const update = useCallback((patch: Partial<BookingDraft> | null) => writeDraft(patch ? { ...(readDraft() as BookingDraft), ...patch } : null), [])
  return { draft, set: writeDraft, update }
}
/** Guest-checkout tokens are kept per booking reference in sessionStorage so the confirmation page can reload. */
export function saveToken(reference: string, token: string | null) { try { if (token) sessionStorage.setItem(`ft-token-${reference}`, token) } catch { /* ignore */ } }
export function loadToken(reference: string): string | null { try { return sessionStorage.getItem(`ft-token-${reference}`) } catch { return null } }
