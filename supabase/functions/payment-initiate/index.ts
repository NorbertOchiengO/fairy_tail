import { adminClient } from '../_shared/clients.ts'
import { loadAuthorisedBooking } from '../_shared/bookingAccess.ts'
import { randomToken } from '../_shared/crypto.ts'
import { HttpError, fromDbError, readJson, serve, str } from '../_shared/http.ts'
import { providerForMethod } from '../_shared/payments/registry.ts'
import type { PaymentMethod } from '../_shared/payments/types.ts'

// POST { reference, accessToken?, kind:'deposit'|'balance'|'full', method, phone? } → InitiatePaymentResult
serve(async (req) => {
  const body = await readJson(req)
  const kind = str(body.kind, 10) as 'deposit' | 'balance' | 'full'
  const method = str(body.method, 10) as PaymentMethod
  if (!['deposit', 'balance', 'full'].includes(kind)) throw new HttpError('validation', 'Invalid payment kind.')
  const db = adminClient()
  const found = await loadAuthorisedBooking(db, req, str(body.reference, 20), str(body.accessToken, 200) || null)
  if (!found) throw new HttpError('not_found', 'Booking not found.')
  const b = found.booking
  if (!['awaiting_payment', 'partially_paid', 'confirmed'].includes(b.status))
    throw new HttpError('conflict', b.status === 'expired' ? 'This booking’s payment window has expired. Please start a new booking.' : 'This booking cannot accept payment.')
  const outstanding = Number(b.total_minor) - Number(b.amount_paid_minor)
  if (outstanding <= 0) throw new HttpError('conflict', 'This booking is already fully paid.')
  const amount = kind === 'deposit' ? Math.min(Number(b.deposit_minor), outstanding) : outstanding   // amount is derived server-side, never from the client
  const provider = providerForMethod(method)

  // Idempotency: reuse the open payment for the same booking/kind/amount instead of creating a second charge.
  const { data: open } = await db.from('payments').select('*').eq('booking_id', b.id).eq('kind', kind).eq('amount_minor', amount).eq('status', 'pending').maybeSingle()
  if (open) return { payment: open, redirectUrl: null, customerInstruction: provider.isSandbox ? 'SANDBOX: use the buttons to simulate the outcome.' : 'Waiting for payment confirmation…', isSandbox: provider.isSandbox }

  const idem = `${b.id}:${kind}:${amount}:${randomToken(4)}`
  const { data: payment, error } = await db.from('payments').insert({
    booking_id: b.id, provider: provider.id, method, kind, amount_minor: amount, currency: b.currency, status: 'pending', idempotency_key: idem,
    expires_at: new Date(Date.now() + 15 * 60_000).toISOString(), is_sandbox: provider.isSandbox,
  }).select().single()
  if (error) throw fromDbError(error)

  const site = Deno.env.get('SITE_URL')?.split(',')[0] ?? ''
  const result = await provider.initiate({
    paymentId: payment.id, bookingReference: b.reference, amountMinor: amount, currency: b.currency, idempotencyKey: idem, method,
    customer: { name: b.guest_name, email: b.guest_email, phone: str(body.phone, 40) || null },
    returnUrl: `${site}/booking/confirmation/${b.reference}`, callbackUrl: `${Deno.env.get('SUPABASE_URL')}/functions/v1/payment-webhook?provider=${provider.id}`, description: `Booking ${b.reference}`,
  })
  await db.from('payment_attempts').insert({ payment_id: payment.id, provider: provider.id, status: result.status, request: { method, amount, kind }, response: result.raw ?? { providerReference: result.providerReference }, error: result.error ?? null })
  if (result.status === 'failed') {
    await db.rpc('apply_payment_result', { p_payment: payment.id, p_status: 'failed', p_provider_ref: null, p_reason: result.error ?? 'Provider rejected the request' })
    throw new HttpError('payment', result.error ?? 'The payment could not be started.')
  }
  const { data: updated } = await db.from('payments').update({ provider_reference: result.providerReference }).eq('id', payment.id).select().single()
  await db.from('bookings').update({ payment_status: 'pending' }).eq('id', b.id).in('payment_status', ['unpaid', 'failed'])
  return { payment: updated ?? payment, redirectUrl: result.redirectUrl, customerInstruction: result.customerInstruction, isSandbox: provider.isSandbox }
})
