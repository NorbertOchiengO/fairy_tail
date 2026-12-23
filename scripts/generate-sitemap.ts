// Writes public/sitemap.xml. Static routes + catalogue slugs from the demo seed.
// For a live Supabase project, run with SITEMAP_FROM_DB=1 and SUPABASE_URL / SUPABASE_ANON_KEY to read published slugs instead.
import { writeFileSync } from 'node:fs'
import { buildSeed } from '../src/data/seed'

const site = (process.env.VITE_SITE_URL ?? 'http://localhost:5173').replace(/\/$/, '')
const statics = ['/', '/accommodation', '/experiences', '/packages', '/dining', '/events', '/gallery', '/about', '/contact', '/faq', '/policies/privacy', '/policies/terms', '/policies/cancellation']
let slugs: Record<'accommodations' | 'experiences' | 'packages', string[]>
if (process.env.SITEMAP_FROM_DB === '1') {
  const { SUPABASE_URL: url, SUPABASE_ANON_KEY: key } = process.env
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_ANON_KEY are required with SITEMAP_FROM_DB=1')
  const get = async (t: string) => ((await (await fetch(`${url}/rest/v1/${t}?select=slug&status=eq.published`, { headers: { apikey: key, Authorization: `Bearer ${key}` } })).json()) as { slug: string }[]).map((r) => r.slug)
  slugs = { accommodations: await get('accommodations'), experiences: await get('experiences'), packages: await get('packages') }
} else {
  const s = buildSeed()
  const pub = <T extends { slug: string; status: string }>(r: T[] = []) => r.filter((x) => x.status === 'published').map((x) => x.slug)
  slugs = { accommodations: pub(s.accommodations), experiences: pub(s.experiences), packages: pub(s.packages) }
}
const urls = [...statics, ...slugs.accommodations.map((s) => `/accommodation/${s}`), ...slugs.experiences.map((s) => `/experiences/${s}`), ...slugs.packages.map((s) => `/packages/${s}`)]
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${site}${u}</loc></url>`).join('\n')}\n</urlset>\n`
writeFileSync('public/sitemap.xml', xml)
writeFileSync('public/robots.txt', readRobots(site))
console.log(`sitemap.xml written (${urls.length} urls) for ${site}`)
function readRobots(base: string) { return `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /account\nDisallow: /booking\nSitemap: ${base}/sitemap.xml\n` }
