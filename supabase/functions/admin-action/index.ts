import { adminClient, audit, hasPermission, requireCaller, requirePermission } from '../_shared/clients.ts'
import { refundFor } from '../_shared/bookingAccess.ts'
import { HttpError, fromDbError, isEmail, readJson, serve, str } from '../_shared/http.ts'
import { notify } from '../_shared/notifications.ts'
import { getProvider } from '../_shared/payments/registry.ts'
import type { AppRole } from '../_shared/types.ts'

// POST { action, ...args }. JWT is REQUIRED; every action re-checks permission in the DB (has_permission) before
// touching anything with the service role, and writes an audit_logs row. Mirrors AdminApi in src/services/api.types.ts.
const ROLES: AppRole[] = ['super_admin', 'resort_manager', 'reservations_officer', 'finance_officer', 'content_manager']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const id = (v: unknown, label = 'id') => { if (typeof v !== 'string' || !UUID.test(v)) throw new HttpError('validation', `Invalid ${label}.`); return v }
const rpc = async (db: ReturnType<typeof adminClient>, fn: string, args: Record<string, unknown>) => {
  const { data, error } = await db.rpc(fn, args)
  if (error) throw fromDbError(error)
  return data
}

serve(async (req) => {
  const body = await readJson(req)
  const action = str(body.action, 40)
  const db = adminClient()
  const need = (...p: Parameters<typeof requirePermission> extends [Request, ...infer R] ? R : never) => requirePermission(req, ...p)

  switch (action) {
    case 'confirmBooking': {
      const u = await need('bookings.write'); const bid = id(body.bookingId, 'booking')
      const b = await rpc(db, 'confirm_booking', { p_booking: bid, p_actor: u.id, p_note: str(body.note, 500) || null })
      await audit(db, u.id, 'booking.confirm', 'bookings', bid)
      await notify(db, { userId: b.user_id, email: b.guest_email, audience: 'user', type: 'booking.confirmed', title: `Booking ${b.reference} confirmed`, body: 'Your booking has been confirmed.', data: { reference: b.reference }, channels: ['in_app', 'email'] })
      return { booking: strip(b) }
    }
    case 'completeBooking': {
      const u = await need('bookings.write'); const bid = id(body.bookingId, 'booking')
      const { data, error } = await db.from('bookings').update({ status: 'completed' }).eq('id', bid).select().single()
      if (error) throw fromDbError(error)
      await audit(db, u.id, 'booking.complete', 'bookings', bid)
      return { booking: strip(data) }
    }
    case 'cancelBooking': {
      const u = await need('bookings.cancel'); const bid = id(body.bookingId, 'booking')
      const mode = str(body.refund, 10)
      if (!['policy', 'full', 'none'].includes(mode)) throw new HttpError('validation', 'Invalid refund mode.')
      const { data: b } = await db.from('bookings').select('*').eq('id', bid).maybeSingle()
      if (!b) throw new HttpError('not_found', 'Booking not found.')
      const paid = Number(b.amount_paid_minor) - Number(b.amount_refunded_minor)
      let refundMinor = 0
      if (paid > 0 && mode === 'full') refundMinor = paid
      if (paid > 0 && mode === 'policy') {
        const { data: items } = await db.from('booking_items').select('accommodation_id, experience_id, package_id').eq('booking_id', bid)
        refundMinor = (await refundFor(db, b, items ?? [])).refundMinor
      }
      const out = await rpc(db, 'cancel_booking', { p_booking: bid, p_reason: str(body.reason, 1000) || 'Cancelled by staff', p_actor: u.id, p_refund_minor: refundMinor })
      await audit(db, u.id, 'booking.cancel', 'bookings', bid, { mode, refundMinor })
      return { booking: strip(out) }
    }
    case 'modifyBooking': {
      const u = await need('bookings.write'); const bid = id(body.bookingId, 'booking')
      const input = (body.input ?? {}) as Record<string, unknown>
      const patch: Record<string, unknown> = {}
      if (input.guest_name !== undefined) patch.guest_name = str(input.guest_name, 200)
      if (input.guest_email !== undefined) { const e = str(input.guest_email, 320).toLowerCase(); if (!isEmail(e)) throw new HttpError('validation', 'Invalid email.'); patch.guest_email = e }
      if (input.guest_phone !== undefined) patch.guest_phone = str(input.guest_phone, 40) || null
      if (input.special_requests !== undefined) patch.special_requests = str(input.special_requests, 2000) || null
      if (!Object.keys(patch).length) throw new HttpError('validation', 'Nothing to change.')
      const { data, error } = await db.from('bookings').update(patch).eq('id', bid).select().single()
      if (error) throw fromDbError(error)
      await audit(db, u.id, 'booking.modify', 'bookings', bid, patch)
      return { booking: strip(data) }
    }
    case 'recordManualPayment': {
      const u = await need('bookings.write', 'payments.refund'); const bid = id(body.bookingId, 'booking')
      const input = (body.input ?? {}) as Record<string, unknown>
      const amount = Number(input.amountMinor)
      const method = str(input.method, 10)
      if (!['cash', 'bank', 'mpesa', 'card'].includes(method)) throw new HttpError('validation', 'Invalid method.')
      const { data: b } = await db.from('bookings').select('*').eq('id', bid).maybeSingle()
      if (!b) throw new HttpError('not_found', 'Booking not found.')
      if (!Number.isInteger(amount) || amount <= 0 || amount > Number(b.total_minor) - Number(b.amount_paid_minor)) throw new HttpError('validation', 'Amount must be between 0 and the outstanding balance.')
      const { data: p, error } = await db.from('payments').insert({ booking_id: bid, provider: 'manual', method, kind: 'manual', amount_minor: amount, currency: b.currency, status: 'pending', provider_reference: str(input.reference, 100) || null, idempotency_key: `manual:${bid}:${crypto.randomUUID()}`, recorded_by: u.id, is_sandbox: false }).select().single()
      if (error) throw fromDbError(error)
      await rpc(db, 'apply_payment_result', { p_payment: p.id, p_status: 'succeeded', p_provider_ref: p.provider_reference, p_reason: null })
      await audit(db, u.id, 'payment.manual', 'payments', p.id, { amount, method, note: str(input.note, 500) })
      const { data: fresh } = await db.from('payments').select('*').eq('id', p.id).single()
      return { payment: fresh }
    }
    case 'requestRefund': {
      const u = await need('payments.refund'); const pid = id(body.paymentId, 'payment')
      const amount = Number(body.amountMinor)
      const { data: p } = await db.from('payments').select('*').eq('id', pid).maybeSingle()
      if (!p || p.status !== 'succeeded') throw new HttpError('validation', 'Only successful payments can be refunded.')
      const { data: prior } = await db.from('refunds').select('amount_minor, status').eq('payment_id', pid)
      const used = (prior ?? []).filter((r) => !['rejected', 'failed'].includes(r.status)).reduce((s, r) => s + Number(r.amount_minor), 0)
      if (!Number.isInteger(amount) || amount <= 0 || used + amount > Number(p.amount_minor)) throw new HttpError('validation', 'Refund exceeds the amount available to refund.')
      const { data: r, error } = await db.from('refunds').insert({ payment_id: pid, booking_id: p.booking_id, amount_minor: amount, currency: p.currency, reason: str(body.reason, 1000) || null, status: 'requested', requested_by: u.id }).select().single()
      if (error) throw fromDbError(error)
      await db.from('bookings').update({ payment_status: 'refund_pending' }).eq('id', p.booking_id)
      await audit(db, u.id, 'refund.request', 'refunds', r.id, { amount })
      return { refund: r }
    }
    case 'reviewRefund': {
      const u = await need('payments.refund'); const rid = id(body.refundId, 'refund')
      const approve = body.approve === true
      const { data: r } = await db.from('refunds').select('*').eq('id', rid).maybeSingle()
      if (!r || r.status !== 'requested') throw new HttpError('conflict', 'Only requested refunds can be reviewed.')
      if (r.requested_by === u.id && !(await hasPermission(req, 'staff.manage'))) throw new HttpError('forbidden', 'A refund must be approved by someone other than its requester.')
      const { data, error } = await db.from('refunds').update({ status: approve ? 'approved' : 'rejected', approved_by: u.id, failure_reason: approve ? null : str(body.note, 500) || 'Rejected' }).eq('id', rid).select().single()
      if (error) throw fromDbError(error)
      if (!approve) {
        const { data: left } = await db.from('refunds').select('id').eq('booking_id', r.booking_id).in('status', ['requested', 'approved', 'processing'])
        if (!left?.length) await db.from('bookings').update({ payment_status: 'paid' }).eq('id', r.booking_id).eq('payment_status', 'refund_pending')
      }
      await audit(db, u.id, approve ? 'refund.approve' : 'refund.reject', 'refunds', rid, { note: str(body.note, 500) })
      return { refund: data }
    }
    case 'processRefund': {
      const u = await need('payments.refund'); const rid = id(body.refundId, 'refund')
      const { data: r } = await db.from('refunds').select('*').eq('id', rid).maybeSingle()
      if (!r || r.status !== 'approved') throw new HttpError('conflict', 'Only approved refunds can be processed.')
      const { data: p } = await db.from('payments').select('*').eq('id', r.payment_id).single()
      const res = await getProvider(p.provider).refund({ paymentId: p.id, providerReference: p.provider_reference, amountMinor: Number(r.amount_minor), currency: r.currency, reason: r.reason ?? '', idempotencyKey: `refund:${rid}` })
      if (res.status === 'completed') await rpc(db, 'complete_refund', { p_refund: rid, p_provider_ref: res.providerReference, p_actor: u.id })
      else if (res.status === 'processing') await db.from('refunds').update({ status: 'processing', provider_reference: res.providerReference, failure_reason: res.error ?? null }).eq('id', rid)
      else await db.from('refunds').update({ status: 'failed', failure_reason: res.error ?? 'Provider refused the refund' }).eq('id', rid)
      await audit(db, u.id, 'refund.process', 'refunds', rid, { result: res.status })
      const { data } = await db.from('refunds').select('*').eq('id', rid).single()
      return { refund: data }
    }
    case 'confirmManualRefund': { // extra (not in AdminApi): staff confirm an out-of-band payout for a 'processing' refund
      const u = await need('payments.refund'); const rid = id(body.refundId, 'refund')
      await rpc(db, 'complete_refund', { p_refund: rid, p_provider_ref: str(body.reference, 100) || null, p_actor: u.id })
      await audit(db, u.id, 'refund.confirm_manual', 'refunds', rid)
      const { data } = await db.from('refunds').select('*').eq('id', rid).single()
      return { refund: data }
    }
    case 'reconcilePayments': {
      await need('payments.read')
      const { data: pending } = await db.from('payments').select('*').eq('status', 'pending')
      const mismatches: { paymentId: string; local: string; provider: string }[] = []
      for (const p of pending ?? []) {
        const prov = getProvider(p.provider)
        if (!prov.queryStatus || !p.provider_reference) { if (p.expires_at && new Date(p.expires_at) < new Date()) mismatches.push({ paymentId: p.id, local: 'pending', provider: 'expired (no provider lookup available)' }); continue }
        const r = await prov.queryStatus(p.provider_reference).catch(() => null)
        if (r && r.status !== 'cancelled') mismatches.push({ paymentId: p.id, local: 'pending', provider: r.status })
      }
      return { checked: pending?.length ?? 0, mismatches }
    }
    case 'publishContent': {
      const u = await need('content.write'); const key = str(body.key, 80)
      await rpc(db, 'publish_site_content', { p_key: key, p_actor: u.id })
      await audit(db, u.id, 'content.publish', 'site_content', key)
      return { ok: true }
    }
    case 'discardDraftContent': {
      const u = await need('content.write'); const key = str(body.key, 80)
      await db.from('site_content').delete().eq('key', key).eq('status', 'draft')
      await audit(db, u.id, 'content.discard_draft', 'site_content', key)
      return { ok: true }
    }
    case 'setStaffRoles': {
      const u = await need('staff.manage'); const uid = id(body.userId, 'user')
      const roles = (Array.isArray(body.roles) ? body.roles : []) as AppRole[]
      if (roles.some((r) => !ROLES.includes(r))) throw new HttpError('validation', 'Unknown role.')
      if (!roles.includes('super_admin')) { // never lock the organisation out
        const { data: others } = await db.from('user_roles').select('user_id').eq('role', 'super_admin').neq('user_id', uid)
        if (!others?.length) throw new HttpError('conflict', 'There must always be at least one Super Administrator.')
      }
      await db.from('user_roles').delete().eq('user_id', uid)
      if (roles.length) { const { error } = await db.from('user_roles').insert(roles.map((role) => ({ user_id: uid, role, granted_by: u.id }))); if (error) throw fromDbError(error) }
      await audit(db, u.id, 'staff.set_roles', 'user_roles', uid, { roles })
      return { ok: true }
    }
    case 'inviteStaff': {
      const u = await need('staff.manage')
      const email = str(body.email, 320).toLowerCase(); const fullName = str(body.fullName, 200)
      const roles = (Array.isArray(body.roles) ? body.roles : []) as AppRole[]
      if (!isEmail(email) || !fullName || roles.some((r) => !ROLES.includes(r))) throw new HttpError('validation', 'Name, valid email and valid roles are required.')
      let { data: existing } = await db.from('profiles').select('id').ilike('email', email).maybeSingle()
      if (!existing) {
        const site = Deno.env.get('SITE_URL')?.split(',')[0]
        const { data, error } = await db.auth.admin.inviteUserByEmail(email, { data: { full_name: fullName }, redirectTo: site ? `${site}/forgot-password?mode=reset` : undefined })
        if (error) throw new HttpError('unknown', `Could not send the invitation: ${error.message}. Configure Auth email/SMTP, or create the user in the dashboard.`)
        existing = { id: data.user.id }
      }
      if (roles.length) { const { error } = await db.from('user_roles').upsert(roles.map((role) => ({ user_id: existing!.id, role, granted_by: u.id }))); if (error) throw fromDbError(error) }
      await audit(db, u.id, 'staff.invite', 'user_roles', existing.id, { email, roles })
      return { ok: true }
    }
    default:
      await requireCaller(req)
      throw new HttpError('validation', 'Unknown action.')
  }
})

function strip<T extends Record<string, unknown>>(b: T) { const { access_token_hash: _h, ...rest } = b; return rest }
