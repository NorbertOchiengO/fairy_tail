import { adminClient, getCaller } from '../_shared/clients.ts'
import { loadPricingContext, parseQuoteRequest } from '../_shared/context.ts'
import { randomToken, sha256Hex } from '../_shared/crypto.ts'
import { HttpError, fromDbError, isEmail, readJson, serve, str } from '../_shared/http.ts'
import { computeQuote } from '../_shared/pricing.ts'
import { generateReference } from '../_shared/reference.ts'

// POST { request, guest:{name,email,phone}, additionalGuests?, specialRequests?, payOption } → CreateBookingResult
// The browser NEVER sends prices: totals come from computeQuote() on rows loaded here with the service role.
serve(async (req) => {
  const body = await readJson(req)
  const request = parseQuoteRequest(body.request)
  const g = (body.guest ?? {}) as Record<string, unknown>
  const guest = { name: str(g.name, 200), email: str(g.email, 320).toLowerCase(), phone: str(g.phone, 40) || null }
  if (!guest.name || !isEmail(guest.email)) throw new HttpError('validation', 'A valid name and email are required.')
  const extraGuests = (Array.isArray(body.additionalGuests) ? body.additionalGuests : []).slice(0, 50).map((x: Record<string, unknown>) => ({
    full_name: str(x.fullName, 200), age_group: ['adult', 'child', 'infant'].includes(String(x.ageGroup)) ? String(x.ageGroup) : 'adult', is_lead: false,
  })).filter((x: { full_name: string }) => x.full_name)

  const db = adminClient()
  const caller = await getCaller(req)
  const ctx = await loadPricingContext(db, request, caller?.id ?? null)
  const res = computeQuote(request, ctx)
  if (!res.ok) throw new HttpError('validation', res.errors[0].message, res.errors)
  const q = res.quote
  const people = request.adults + request.children
  const dueNow = body.payOption === 'deposit' && q.deposit_applied ? q.deposit_minor : q.total_minor
  const token = caller ? null : randomToken(24)

  const payload: Record<string, unknown> = {
    booking: {
      user_id: caller?.id ?? null, category: request.category, guest_name: guest.name, guest_email: guest.email, guest_phone: guest.phone, currency: q.currency,
      subtotal_minor: q.subtotal_minor, discount_minor: q.discount_minor, service_charge_minor: q.service_charge_minor, tax_minor: q.tax_minor, total_minor: q.total_minor, deposit_minor: dueNow,
      promo_code: q.promo?.code ?? null, special_requests: str(body.specialRequests, 2000) || null, price_breakdown: q, start_date: q.startDate,
      access_token_hash: token ? await sha256Hex(token) : null,
    },
    guests: [{ full_name: guest.name, age_group: 'adult', is_lead: true, email: guest.email, phone: guest.phone }, ...extraGuests],
  }
  const b = payload.booking as Record<string, unknown>
  b.hold_minutes = ctx.settings.holdMinutes
  if (q.promo) b.promotion_id = ctx.promotion?.id ?? null
  if (request.category === 'accommodation') {
    b.end_date = request.checkOut
    payload.accommodation = { accommodation_id: request.accommodationId, check_in: request.checkIn, check_out: request.checkOut, rooms: request.rooms, adults: request.adults, children: request.children, per_room_total_minor: Math.round(q.subtotal_minor / request.rooms), description: `${ctx.accommodation?.name ?? 'Accommodation'} · ${q.nights} night(s)` }
  } else if (request.category === 'experience') {
    payload.experience = { session_id: request.sessionId, experience_id: request.experienceId, adults: request.adults, children: request.children, quantity: people, unit_price_minor: Math.round(q.subtotal_minor / people), total_minor: q.subtotal_minor, description: ctx.experience?.name ?? 'Experience' }
  } else {
    const { data: dep } = await db.from('package_departures').select('returns_on').eq('id', request.departureId).maybeSingle()
    b.end_date = dep?.returns_on ?? null
    payload.package = { departure_id: request.departureId, package_id: request.packageId, adults: request.adults, children: request.children, quantity: people, unit_price_minor: Math.round(q.subtotal_minor / people), total_minor: q.subtotal_minor, description: ctx.pkg?.name ?? 'Package' }
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    b.reference = generateReference()
    const { data, error } = await db.rpc('create_booking_with_holds', { p: payload })
    if (error) {
      if (error.code === '23505' && /reference/.test(error.message)) continue // reference collision: retry with a new one
      throw fromDbError(error)
    }
    return { booking: data.booking, quote: q, accessToken: token, holdExpiresAt: data.booking.hold_expires_at }
  }
  throw new HttpError('unknown', 'Could not allocate a booking reference. Please try again.')
})
