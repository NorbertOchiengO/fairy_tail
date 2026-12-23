import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Alert, EmptyState, PageLoader } from '@/components/ui/Feedback'
import { TextField } from '@/components/ui/Field'
import { useBookingDraft } from '@/lib/bookingDraft'
import { useCountdown } from '@/hooks/useCountdown'
import { StepIndicator } from '@/components/booking/StepIndicator'
import { useSeo } from '@/hooks/useSeo'
import { api } from '@/services/api'
import { ApiError, type InitiatePaymentResult } from '@/services/api.types'
import { isDemoMode } from '@/lib/env'
import { money } from '@/lib/format'
import type { PaymentMethod } from '@shared/payments/types.ts'

export default function PaymentPage() {
  useSeo({ title: 'Payment', noindex: true })
  const nav = useNavigate()
  const { draft } = useBookingDraft()
  const c = draft?.created
  const cd = useCountdown(c?.holdExpiresAt)
  const [method, setMethod] = useState<PaymentMethod>('mpesa')
  const [phone, setPhone] = useState(draft?.guest?.phone ?? '')
  const [pay, setPay] = useState<InitiatePaymentResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const booking = useQuery({ queryKey: ['booking', c?.reference], enabled: !!c, queryFn: () => api.getBooking(c!.reference, { accessToken: c!.accessToken }) })
  const status = useQuery({
    queryKey: ['pay-status', pay?.payment.id], enabled: !!pay && !!c, refetchInterval: (q) => (q.state.data?.status === 'pending' ? 3000 : false),
    queryFn: () => api.getPaymentStatus({ paymentId: pay!.payment.id, reference: c!.reference, accessToken: c!.accessToken }),
  })
  const st = status.data?.status
  useEffect(() => { if (st === 'succeeded' && c) nav(`/booking/confirmation/${c.reference}`) }, [st, c, nav])
  if (!draft || !c) return <EmptyState title="No booking in progress" action={<Link className="underline" to="/booking">Start a booking</Link>} />
  if (booking.isLoading) return <PageLoader />
  const b = booking.data?.booking
  if (!b) return <EmptyState title="Booking not found" />
  if (['expired', 'cancelled'].includes(b.status) || cd.expired) return <EmptyState title="Your hold has expired" body="Your dates were released. Please start a new booking." action={<Link className="underline" to="/accommodation">Browse again</Link>} />
  if (b.payment_status === 'paid') return <Navigate to={`/booking/confirmation/${b.reference}`} replace />
  const kind = draft.guest?.payOption === 'deposit' && b.deposit_minor < b.total_minor ? 'deposit' : 'full'
  const due = kind === 'deposit' ? b.deposit_minor : b.total_minor - b.amount_paid_minor

  const start = async () => {
    setBusy(true); setError(null)
    try { setPay(await api.initiatePayment({ reference: b.reference, accessToken: c.accessToken, kind, method, phone: method === 'mpesa' ? phone : null })) }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Payment could not be started.') } finally { setBusy(false) }
  }
  const resolve = async (outcome: 'succeeded' | 'failed') => { try { await api.sandboxResolve({ paymentId: pay!.payment.id, outcome }); await status.refetch() } catch (e) { setError(e instanceof Error ? e.message : 'Failed') } }

  return (
    <div className="mx-auto max-w-xl">
      <StepIndicator step={3} /><h1 className="h1">Payment</h1>
      <p className="mt-2 text-sm text-muted">Reference <strong>{b.reference}</strong> · hold ends in <span className="tabular-nums">{cd.label}</span></p>
      {(isDemoMode || pay?.isSandbox) && <p className="mt-4 text-xs text-muted" role="note">Test payment — no money is charged.</p>}
      <div className="mt-6 rounded-xl border border-line bg-background p-6">
        <p className="flex items-baseline justify-between font-serif text-3xl"><span>Amount due</span><span className="tabular-nums">{money(due, b.currency)}</span></p>
        <p className="mt-1 text-sm text-muted">{kind === 'deposit' ? `Deposit. Balance of ${money(b.total_minor - due, b.currency)} is due later.` : 'Payment in full.'}</p>
        {!pay ? (
          <div className="mt-6 grid gap-5">
            <fieldset><legend className="mb-2 font-medium">Method</legend>
              <label className="flex items-center gap-2"><input type="radio" name="m" checked={method === 'mpesa'} onChange={() => setMethod('mpesa')} /> M-Pesa (STK push)</label>
              <label className="mt-2 flex items-center gap-2"><input type="radio" name="m" checked={method === 'card'} onChange={() => setMethod('card')} /> Card</label></fieldset>
            {method === 'mpesa' && <TextField label="M-Pesa phone number" type="tel" inputMode="tel" placeholder="0712 345 678" value={phone} onChange={(e) => setPhone(e.target.value)} />}
            {method === 'card' && <Alert tone="info">Card payments are processed on the provider’s secure page; card details never touch this site.</Alert>}
            {error && <Alert tone="danger">{error}</Alert>}
            <Button size="lg" loading={busy} onClick={start}>Pay {money(due, b.currency)}</Button>
          </div>
        ) : (
          <div className="mt-6 grid gap-4" aria-live="polite">
            <Alert tone="info">{pay.customerInstruction}</Alert>
            {st === 'pending' && <p className="text-sm text-muted">Waiting for confirmation…</p>}
            {(st === 'failed' || st === 'expired') && <Alert tone="danger">{status.data?.payment.failure_reason ?? 'The payment did not complete.'}</Alert>}
            {pay.isSandbox && st === 'pending' && <div className="flex flex-wrap gap-3 border-t border-line pt-4"><Button onClick={() => resolve('succeeded')}>Simulate success</Button><Button variant="outline" onClick={() => resolve('failed')}>Simulate failure</Button></div>}
            {(st === 'failed' || st === 'expired') && <Button onClick={() => { setPay(null); setError(null) }}>Try again</Button>}
            {error && <Alert tone="danger">{error}</Alert>}
          </div>)}
      </div>
    </div>
  )
}
