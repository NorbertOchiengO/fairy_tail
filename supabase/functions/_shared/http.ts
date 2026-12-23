import { corsHeaders } from './cors.ts'

export type ErrorCode = 'validation' | 'unavailable' | 'not_found' | 'forbidden' | 'unauthenticated' | 'conflict' | 'payment' | 'unknown'
const STATUS: Record<ErrorCode, number> = { validation: 422, unavailable: 409, not_found: 404, forbidden: 403, unauthenticated: 401, conflict: 409, payment: 402, unknown: 500 }

export class HttpError extends Error {
  code: ErrorCode
  details?: unknown
  constructor(code: ErrorCode, message: string, details?: unknown) {
    super(message)
    this.code = code
    this.details = details
  }
}

/** Map Postgres errors raised by our RPCs (SQLSTATE FT001..FT004) and PostgREST failures to HttpError. */
export function fromDbError(e: { code?: string; message?: string } | null): HttpError {
  const msg = (e?.message ?? 'Database error').replace(/^(unavailable|illegal_transition|invalid_request|not_found):\s*/, '')
  switch (e?.code) {
    case 'FT001': return new HttpError('unavailable', msg)
    case 'FT002': return new HttpError('conflict', msg)
    case 'FT003': return new HttpError('validation', msg)
    case 'FT004': return new HttpError('not_found', msg)
    case '23505': return new HttpError('conflict', 'That record already exists.')
    case '42501': return new HttpError('forbidden', 'You do not have permission to do that.')
    default: return new HttpError('unknown', 'Something went wrong. Please try again.', { code: e?.code })
  }
}

export function json(body: unknown, req?: Request, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(req), 'Content-Type': 'application/json' } })
}

export async function readJson<T = Record<string, unknown>>(req: Request, maxBytes = 64_000): Promise<T> {
  const text = await req.text()
  if (text.length > maxBytes) throw new HttpError('validation', 'Request too large.')
  try {
    return JSON.parse(text || '{}') as T
  } catch {
    throw new HttpError('validation', 'Request body must be valid JSON.')
  }
}

/** Wrap an Edge Function handler: CORS preflight, JSON in/out, uniform error envelope {error:{code,message,details}}. */
export function serve(fn: (req: Request) => Promise<unknown | Response>) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) })
    try {
      const out = await fn(req)
      return out instanceof Response ? out : json(out ?? { ok: true }, req)
    } catch (e) {
      if (e instanceof HttpError) return json({ error: { code: e.code, message: e.message, details: e.details } }, req, STATUS[e.code])
      console.error('Unhandled error', e)
      return json({ error: { code: 'unknown', message: 'Something went wrong. Please try again.' } }, req, 500)
    }
  })
}

export const str = (v: unknown, max = 500): string => (typeof v === 'string' ? v.trim().slice(0, max) : '')
export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 320
