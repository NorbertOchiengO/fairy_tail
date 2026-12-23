# Redesign notes

Everything here is for the resort owner. Nothing below has been confirmed with the owner.

## What changed

- **Home** is rebuilt as eleven sections on alternating grounds. The opening is a depth line of six photographs (`MomentsHero`) driven by one float `p` and the depth table in `src/lib/momentsMath.ts` (unit-tested in `tests/moments.test.ts`), with the real `BookingSearch` in a panel beside it.
- **Motion** runs on GSAP (`gsap`, `@gsap/react`; ScrollTrigger, Observer, SplitText and Flip are all free in the `gsap` package). The `motion` package and the old "Wild Pill" hero are removed. There is no pinning, no smooth-scroll plugin and no scroll hijacking. Vertical wheel scroll is never intercepted.
- **Dining**, **Events** and **Gallery** use the new photographs. The gallery has category chips and a Flip lightbox.
- **Navigation** order is Stay, Dining, Weddings & Events, Experiences, Packages, Gallery, About, Contact, then Book now. Routes are unchanged.
- **Booking** gets a visible three-step indicator and, on phones, a sticky total bar. Step order, validation, pricing and API calls are untouched.
- **Photos** go through `scripts/prepare-photos.mjs` (`node scripts/prepare-photos.mjs <folder-with-originals>`). The originals are not in the repository. Output is `public/photos/*.webp` at 480/640/800/1200 px (never upscaled), `src/data/localPhotos.ts` and `public/brand/*`.
- `/gallery` now reads `src/data/localPhotos.ts`, not the admin gallery tables. The admin Gallery tabs still work but no longer feed that page. Say if you want the two merged.
- The seeded event images now point at local photos (`supabase/seed.sql` regenerated). The demo database key moved to `ft-demo-db-v4` so existing browsers pick this up.
- Free-text image fields in admin (events, gallery images, content JSON) accept `photo:<slug>` as well as a path or URL. The catalogue image managers still work by upload.

## Photo rights (all unconfirmed)

Many filenames are Pinterest pin IDs or captions that name other businesses and photographers. Treat every photo as a **stand-in**. Replace them with the resort's own photography before launch, or get written permission. Alt text describes only what is visible, and no caption claims a photo shows the resort.

| Slug | Original file | Category | Used in | Rights |
|---|---|---|---|---|
| `weddings-night` | Kenyan Destinations Safaris Weddings Elopements Adventures Love Story Antony Trivet Lifestyle Luxury (2).jpg | weddings | Hero 1, gallery | unconfirmed |
| `grill-platter` | Kenyan Nyama Choma.jpg | dining | Hero 2, Dining, gallery | unconfirmed |
| `ceremony-lawn` | 790592909623244932.jpg | events | Hero 3, gallery | unconfirmed |
| `tilapia-ugali` | pap fish okra and vegetables.jpg | dining | Hero 4, Dining | unconfirmed |
| `hall-modern` | Conference.jpg | events | Hero 5, Meetings, Events, gallery | unconfirmed |
| `family-party` | 1008876754067006422.jpg | family | Hero 6, Family, Events | unconfirmed |
| `weddings-arch` | Destination Wedding Elopement Photographers Kenyan.jpg | weddings | Weddings, gallery | unconfirmed |
| `marquee-white` | Kenyan Wedding Photography (1).jpg | weddings | Weddings, Events | unconfirmed |
| `ceremony-chairs` | Ceremony.jpg | events | Events page | unconfirmed |
| `hall-wood` | Conference Facilities.jpg | events | Meetings, Events | unconfirmed |
| `lakeside-aerial` | 653022014817525706.jpg | events | Events page | unconfirmed |
| `lawn-table` | 895090494760672905.jpg | dining | Welcome | unconfirmed |
| `grill-board` | 1103874558716342315.jpg | dining | Welcome | unconfirmed |
| `kenyan-cuisine` | Kenyan cuisine.jpg | dining | Gallery | unconfirmed |
| `beef-plantain` | Kenyan Beef Bites with Fried Plantains and Greens.jpg | dining | Dining page | unconfirmed |
| `brunch-table` | Brunchh.jpg | dining | Dining page | unconfirmed |
| `breakfast-1` | Breakfast #U2615#U2615.jpg | dining | Dining page strip | unconfirmed |
| `breakfast-2` | Boiled Arrowroot, Scrambled Eggs, Avocado & Tea _ Kenyan Breakfast.jpg | dining | Dining page strip | unconfirmed |
| `breakfast-3` | Delicious Homemade Chapati Breakfast Platter with Sausages & Fresh Salad.jpg | dining | Dining page strip | unconfirmed |
| `breakfast-4` | Kenyan Breakfast Platter with Pancakes, Sausages, Vegetables & Tea.jpg | dining | Dining page strip | unconfirmed |
| `breakfast-5` | Kenyan Breakfast with Boiled Arrowroot, Scrambled Eggs & Tea.jpg | dining | Dining page strip | unconfirmed |
| `breakfast-6` | Kenyan Mandazi with Green Gram Stew, Avocado Salad & Chai.jpg | dining | Dining page strip | unconfirmed |
| `rustic-hall` | Kenyan Indian Asian Sangeet Henna Weddings Picture.jpg | events | Events page, seed event image | unconfirmed |

### Not used, on purpose

Photos showing another business's name or logo, identifiable guests or couples, a US skyline, a coastal high-rise pool, an AI-looking lobby, two truncated large files, and beach set-ups (we have not been told the resort is on a beach).

## Logos

The pack contained only `Fairy Tail Golden Resort Logo.png`. There was **no separate emblem file**, so the emblem is cropped from the lockup. Transparency comes from brightness (the originals sit on solid black); colours are untouched. The wordmark edges in the source look slightly clipped. **Please send vector or transparent masters.** Use the logo on dark grounds only.

## Stand-ins still in place

- Room, experience and package images are still the generated scene art (`demo:`), because the pack has no room photos.
- Contact address and map coordinates (Lake Naivasha) are stand-ins from earlier work.

## Text that does not match a resort and restaurant

These sentences are in the data and were left alone for the owner to rewrite (`src/config/contentDefaults.ts`, `src/data/seed.ts`):

- Home hero subheading (CMS, no longer shown on the home page): "Lodges in the trees, long-table dinners, valley trails…"
- Home story (CMS, no longer shown): "quiet lodges to sleep in, trails and water to wake up to… a fire to end the day beside", and the stats "6 Stay styles / 10 Experiences / 6 Curated packages".
- Home pillars: "Guided trails, water mornings, riding, stargazing…".
- Dining intro: "Breakfast on the veranda, long-table suppers and sundowners by the fire."
- Location: "Valley viewpoint", "Lakeside picnic site", "Local craft market" distances; "Roughly 90 minutes by road from Nairobi"; "A map appears once real coordinates are configured…".
- Seeded accommodation (lodges, a fireplace, a soaking tub), experiences (summit hike, guided walk, lake paddle) and packages.
- Footer contact details and the `fairytail.example` email are placeholders.

## Facts the owner must confirm

Address and map location; opening hours; room types and counts; whether there is a pool, a play area, a beach or a lake frontage; event capacities and starting prices in the seed; real contact details; whether the promo code on the final section is live; who owns each photograph.

## Not tested here

Real Supabase, Edge Functions, M-Pesa or card payments, email or SMS. Real device touch (phone drags were exercised with emulated touch only). Screen readers. The OpenStreetMap embed was blocked in the test sandbox, so the map was seen as its empty state only.
