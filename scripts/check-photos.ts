// Verifies every Unsplash photo id in src/data/photos.ts still resolves. Run: npm run photos:check
// (needs normal internet access; HEAD requests only)
import { PHOTO_POOLS, unsplashUrl } from '../src/data/photos'

const ids = [...new Set(Object.values(PHOTO_POOLS).flat())]
let bad = 0
for (const id of ids) {
  try {
    const r = await fetch(unsplashUrl(id, 400), { method: 'HEAD' })
    const ok = r.ok && (r.headers.get('content-type') ?? '').startsWith('image/')
    if (!ok) { bad++; console.log(`✗ ${r.status} ${id}`) }
  } catch (e) { bad++; console.log(`✗ ${id} ${(e as Error).message}`) }
}
console.log(`${ids.length - bad}/${ids.length} photos OK`)
process.exit(bad ? 1 : 0)
