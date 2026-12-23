// Usage: node scripts/prepare-photos.mjs <folder-with-originals>
// Reads the chosen originals (never committed), writes public/photos/*.webp, public/brand/*.png and src/data/localPhotos.ts.
// Filenames contain spaces and symbols, so everything goes through Node, never shell globbing.
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const src = process.argv[2]
if (!src) { console.error('Usage: node scripts/prepare-photos.mjs <originals-folder>'); process.exit(1) }
const WIDTHS = [480, 640, 800, 1200]
const root = path.resolve(import.meta.dirname, '..')

/** slug, original file, category, focal point (object-position), alt text (describes only what is visible). */
const PHOTOS = [
  ['weddings-night', 'Kenyan Destinations Safaris Weddings Elopements Adventures Love Story Antony Trivet Lifestyle Luxury (2).jpg', 'weddings', '50% 40%', 'Evening garden set-up with string lights over a flower-decorated sweetheart table'],
  ['grill-platter', 'Kenyan Nyama Choma.jpg', 'dining', '50% 50%', 'Grilled meat on a wooden board with ugali and kachumbari'],
  ['ceremony-lawn', '790592909623244932.jpg', 'events', '50% 60%', 'Lawn ceremony aisle strewn with white petals under a tree'],
  ['tilapia-ugali', 'pap fish okra and vegetables.jpg', 'dining', '50% 45%', 'Grilled tilapia with ugali, okra, greens and fried plantain'],
  ['hall-modern', 'Conference.jpg', 'events', '50% 50%', 'Large hall laid out with round tables and white chair covers'],
  ['family-party', '1008876754067006422.jpg', 'family', '50% 45%', 'Aerial view of a garden party set-up with a bouncy castle and a small carousel'],
  ['weddings-arch', 'Destination Wedding Elopement Photographers Kenyan.jpg', 'weddings', '50% 55%', 'Flower arch on a lawn with white chairs set out for a ceremony'],
  ['marquee-white', 'Kenyan Wedding Photography (1).jpg', 'weddings', '50% 50%', 'White draped marquee with round tables and an aisle of white carpet'],
  ['ceremony-chairs', 'Ceremony.jpg', 'events', '50% 55%', 'Garden ceremony with gold chairs facing a floral backdrop'],
  ['hall-wood', 'Conference Facilities.jpg', 'events', '50% 50%', 'Long meeting hall with timber trusses, chandeliers and rows of tables'],
  ['lakeside-aerial', '653022014817525706.jpg', 'events', '50% 50%', 'Aerial view of a lakeside lawn laid out for a large event'],
  ['lawn-table', '895090494760672905.jpg', 'dining', '50% 40%', 'Table set for a meal beside a lawn'],
  ['grill-board', '1103874558716342315.jpg', 'dining', '50% 50%', 'Mixed grill and sides served on a board'],
  ['kenyan-cuisine', 'Kenyan cuisine.jpg', 'dining', '50% 50%', 'Bowls of stews and grains with grilled chicken and greens'],
  ['beef-plantain', 'Kenyan Beef Bites with Fried Plantains and Greens.jpg', 'dining', '50% 50%', 'Beef bites with fried plantain, greens and pickled red cabbage'],
  ['brunch-table', 'Brunchh.jpg', 'dining', '50% 50%', 'Table laid with pastries, samosas and plates for brunch'],
  ['breakfast-1', 'Breakfast #U2615#U2615.jpg', 'dining', '50% 50%', 'Pancake rolls and sausages with milky tea and a small bowl of vegetables'],
  ['breakfast-2', 'Boiled Arrowroot, Scrambled Eggs, Avocado & Tea _ Kenyan Breakfast.jpg', 'dining', '50% 50%', 'Boiled arrowroot, scrambled eggs, avocado and tea on a wooden platter'],
  ['breakfast-3', 'Delicious Homemade Chapati Breakfast Platter with Sausages & Fresh Salad.jpg', 'dining', '50% 50%', 'Chapati rolls, sausages and a fresh salad with tea on a wooden platter'],
  ['breakfast-4', 'Kenyan Breakfast Platter with Pancakes, Sausages, Vegetables & Tea.jpg', 'dining', '50% 50%', 'Pancakes, sausages, vegetables and tea on a round wooden board'],
  ['breakfast-5', 'Kenyan Breakfast with Boiled Arrowroot, Scrambled Eggs & Tea.jpg', 'dining', '50% 50%', 'Arrowroot, scrambled eggs and tea on a wooden platter'],
  ['breakfast-6', 'Kenyan Mandazi with Green Gram Stew, Avocado Salad & Chai.jpg', 'dining', '50% 50%', 'Mandazi with green gram stew, avocado salad and chai'],
  ['rustic-hall', 'Kenyan Indian Asian Sangeet Henna Weddings Picture.jpg', 'events', '50% 50%', 'Timber hall with round tables set for a celebration'],
]

fs.mkdirSync(path.join(root, 'public/photos'), { recursive: true })
fs.mkdirSync(path.join(root, 'public/brand'), { recursive: true })
const entries = []
for (const [slug, file, category, focal, alt] of PHOTOS) {
  const input = path.join(src, file)
  if (!fs.existsSync(input)) { console.error(`MISSING: ${file}`); process.exitCode = 1; continue }
  const base = sharp(input, { failOn: 'none' }).rotate() // auto-orient; metadata is dropped on output
  const meta = await base.metadata()
  const ow = meta.width, oh = meta.height
  const widths = WIDTHS.filter((w) => w <= ow)
  if (!widths.length || widths.at(-1) < ow) widths.push(ow) // never upscale; include the natural width as the top size
  const uniq = [...new Set(widths.filter((w) => w <= ow))]
  for (const w of uniq) await base.clone().resize({ width: w, withoutEnlargement: true }).webp({ quality: 72, effort: 6 }).toFile(path.join(root, `public/photos/${slug}-${w}.webp`))
  const ph = await base.clone().resize(24).blur(1.2).webp({ quality: 40 }).toBuffer()
  entries.push({ slug, widths: uniq, width: ow, height: oh, focal, alt, category, rights: 'unconfirmed', blur: `data:image/webp;base64,${ph.toString('base64')}` })
}

// Logos: luminance becomes alpha (the originals sit on solid black). Never redrawn or recoloured.
const logoIn = path.join(src, 'Fairy Tail Golden Resort Logo.png')
if (fs.existsSync(logoIn)) {
  // Alpha = smoothstep of the brightest channel (0.65 to 0.90): the artwork stays, the black ground and glow haze fall away. Colours are untouched.
  const colour = await sharp(logoIn).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const info = colour.info
  const out = Buffer.from(colour.data)
  for (let i = 0; i < out.length; i += 4) {
    const m = Math.max(out[i], out[i + 1], out[i + 2]) / 255
    const t = Math.min(1, Math.max(0, (m - 0.65) / 0.25))
    out[i + 3] = Math.round(t * t * (3 - 2 * t) * 255)
  }
  const full = sharp(out, { raw: info })
  await full.clone().extract({ left: 385, top: 0, width: 770, height: 549 }).resize({ height: 512, width: 512, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(path.join(root, 'public/brand/emblem-512.png'))
  await full.clone().extract({ left: 385, top: 0, width: 770, height: 549 }).resize({ height: 128, width: 128, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 88, alphaQuality: 95 }).toFile(path.join(root, 'public/brand/emblem-128.webp'))
  await full.clone().extract({ left: 70, top: 0, width: 1400, height: 1005 }).resize({ width: 960 }).webp({ quality: 86, alphaQuality: 95 }).toFile(path.join(root, 'public/brand/lockup-960.webp'))
} else { console.error('Logo not found'); process.exitCode = 1 }

const ts = `// Generated by scripts/prepare-photos.mjs. Do not edit by hand.
// Every photo is a stand-in with unconfirmed rights: see docs/REDESIGN_NOTES.md.
export type PhotoCategory = 'dining' | 'weddings' | 'events' | 'family'
export interface LocalPhoto { slug: string; widths: number[]; width: number; height: number; focal: string; alt: string; category: PhotoCategory; rights: 'unconfirmed' | 'confirmed'; blur: string }
export const LOCAL_PHOTOS: Record<string, LocalPhoto> = ${JSON.stringify(Object.fromEntries(entries.map((e) => [e.slug, e])), null, 2)}
export const photoList = Object.values(LOCAL_PHOTOS)
`
fs.writeFileSync(path.join(root, 'src/data/localPhotos.ts'), ts)
console.log(`${entries.length} photos written`)
