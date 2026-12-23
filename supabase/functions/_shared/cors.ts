// CORS for browser callers. Set SITE_URL to lock to your origin in production (comma separated allowed).
export function corsHeaders(req?: Request): Record<string, string> {
  const allowed = (Deno.env.get('SITE_URL') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  const origin = req?.headers.get('origin') ?? ''
  const allow = allowed.length === 0 ? '*' : allowed.includes(origin) ? origin : allowed[0]
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    Vary: 'Origin',
  }
}
