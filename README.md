# Fairy Tail — resort, experiences & packages booking platform

A premium hospitality / travel platform: a public editorial website, a central booking engine (stays, experiences, packages), a customer portal and a role-based admin dashboard with a CMS.

> **Content note.** Imagery is real photography from [Unsplash](https://unsplash.com) (hot-linked under the Unsplash License; ids live in `src/data/photos.ts`, check them with `npm run photos:check`). Names, prices, addresses and copy are placeholders to be replaced with the real business's details. No guest reviews are seeded; the testimonials section appears once genuine reviews are published. Payments run through a **sandbox** provider (no money moves) until M-Pesa/card are configured — set `VITE_SHOW_DEMO_NOTICES=true` to bring back the demo banner and demo sign-in shortcuts.

## Two run modes

| Mode | When | Data | Payments |
|---|---|---|---|
| **Demo** | `VITE_SUPABASE_URL` empty (default) | Browser `localStorage`, seeded on first load | **Sandbox only**, labelled on screen |
| **Supabase** | URL + anon key set | Postgres + Auth + Storage + Edge Functions | Sandbox (if enabled) → M-Pesa / card when configured |

Demo mode exists so the whole product can be explored with zero setup. It is *not* a security boundary — real enforcement lives in the database (RLS, constraints) and Edge Functions.

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173  (demo mode)
npm test             # 45 tests: pricing, availability, booking integrity, SQL/RLS
npm run build        # typecheck + production build
```

Demo sign-ins (password `demo1234`, demo mode only): `customer@`, `admin@`, `manager@`, `reservations@`, `finance@`, `content@` `demo.fairytail.test`.

## What is in the box

- **Public site**: home, accommodation, experiences, packages (+ bespoke enquiry), dining (menus, table requests, private dining), events (quotation requests), gallery with lightbox, about, contact, FAQ, policy pages, 404.
- **Booking**: `/booking` (details, extras, promo) → `/booking/review` (creates a timed inventory hold) → `/booking/payment` → `/booking/confirmation/:reference`. Guest checkout supported; guests re-open bookings with a per-booking access token.
- **Customer portal**: bookings (detail, cancellation request, review after stay), payments, favourites, profile.
- **Admin**: dashboard (live figures + charts), bookings (filters, confirm / complete / cancel / manual payment / edit, CSV), accommodation (+units, rates, seasons, blocks, images), experiences (+sessions), packages (+departures, itinerary), events & quotations, dining & table requests, customers, payments (+ refund approval workflow, reconciliation), promotions, content CMS (draft → publish), reports (CSV), staff & roles, settings, audit log.
- **Roles**: Super Administrator, Resort Manager, Reservations Officer, Finance Officer, Content Manager (`supabase/functions/_shared/permissions.ts` is the single source; mirrored into `role_permissions`).

## Architecture

```
supabase/functions/_shared/   pure TypeScript shared by browser, tests AND Edge Functions
                              (pricing, availability, status machine, cancellation, permissions, payment adapters)
supabase/migrations/          0001–0007: enums, 48 tables, triggers, RPCs, RLS, storage buckets, permission seed
supabase/functions/*          Edge Functions: quote, create-booking, payment-initiate/-status/-webhook, ...
src/services/                 store + auth + api each with a demo and a Supabase implementation behind one interface
src/pages, src/components     UI
```

Key rules enforced server-side: prices are recomputed from the database on every quote/booking (the client's numbers are never trusted); inventory holds expire; a Postgres **exclusion constraint** makes double-booking a unit impossible even if application code is bypassed; booking status transitions are guarded by a trigger and history is recorded; payment status is separate from booking status; payment results are applied idempotently; refunds need a second approval.

## Verification status (be honest about what is proven)

| Area | Evidence |
|---|---|
| Pricing, availability, hold expiry, concurrency, idempotent payments, forged/duplicate sandbox webhooks, cancellation + refund permissions | 29 automated tests against the demo backend |
| SQL migrations, seed, exclusion constraint, capacity limits, hold expiry, idempotent `apply_payment_result`, status guard, RLS isolation, role-escalation prevention | 16 automated tests executing the **real SQL** on Postgres (PGlite) |
| UI flows | Manually driven in headless Chromium: guest booking → hold → sandbox payment → confirmation; all public, account and admin routes load without console errors for each role |
| **Not verified** | Deployment to a hosted Supabase project; the Edge Functions running on Deno (written to share the tested logic but never executed); **M-Pesa Daraja live/sandbox calls**; any card gateway; email/SMS delivery; Supabase Storage uploads; real-world load |

Treat the unverified rows as "implemented, untested" until you run them against your own project — see `docs/DEPLOYMENT.md`.

## Documentation

- `docs/DEPLOYMENT.md` — Supabase setup, secrets, Edge Functions, cron, auth, storage, hosting
- `docs/PAYMENTS.md` — provider model, M-Pesa, card slot, sandbox, webhooks, refunds, reconciliation
- `docs/DATABASE.md` — schema, constraints, RLS model, roles
- `docs/PRODUCTION_CHECKLIST.md` — everything still required before real launch
- `legacy/` — the original landing page this project replaced (untouched)

## Accessibility, SEO, performance

Semantic landmarks, skip link, visible focus, labelled forms with inline errors, keyboard-operable calendar/modals/lightbox, `prefers-reduced-motion` respected, light/dark theme, AA-checked colour pairs. Per-page titles/descriptions, `noindex` on private pages, `npm run seo:generate` writes `sitemap.xml` + `robots.txt`. Routes are code-split; fonts are self-hosted.

## Photos and redesign

See `docs/REDESIGN_NOTES.md`. To rebuild the optimised photos: `node scripts/prepare-photos.mjs <folder-with-originals>` (needs `sharp`, already a dev dependency). Photo rights are unconfirmed until the owner says otherwise.
