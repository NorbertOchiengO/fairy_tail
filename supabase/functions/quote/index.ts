import { adminClient, getCaller } from '../_shared/clients.ts'
import { loadPricingContext, parseQuoteRequest } from '../_shared/context.ts'
import { computeQuote } from '../_shared/pricing.ts'
import { checkAvailability } from '../_shared/availabilityCheck.ts'
import { readJson, serve } from '../_shared/http.ts'

// POST { request, checkAvailability? } → { result: QuoteResult, availability?: AvailabilityCheck }
serve(async (req) => {
  const body = await readJson(req)
  const request = parseQuoteRequest(body.request)
  const db = adminClient()
  const caller = await getCaller(req)
  const result = computeQuote(request, await loadPricingContext(db, request, caller?.id ?? null))
  const availability = body.checkAvailability && result.ok ? await checkAvailability(db, request) : undefined
  return { result, availability }
})
