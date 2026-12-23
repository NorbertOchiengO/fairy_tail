# Deployment

## 1. Create the Supabase project
1. Create a project; note the URL, anon key and service-role key.
2. `npm i -g supabase` then `supabase link --project-ref <ref>`.
3. Apply the schema: `supabase db push` (runs `supabase/migrations/0001…0007`).
4. (Optional demo data) load `supabase/seed.sql`. **Do not load demo seed into a real production database.** Regenerate with `npm run db:seed:generate`.
5. Create your first administrator: sign up through the site, then in the SQL editor run `select bootstrap_super_admin('you@yourdomain.com');`.

## 2. Auth
- Dashboard → Authentication → URL configuration: Site URL = your domain; add redirect URLs `https://<domain>/account` and `https://<domain>/forgot-password`.
- Keep email confirmations enabled; configure an SMTP provider (Supabase's default sender is rate-limited and not for production).
- Customer sign-up is open; staff roles are only grantable by a Super Administrator (RLS-enforced).

## 3. Storage
`0006_storage.sql` creates buckets: public media (images for catalogue/gallery/content; staff-write, public-read) and private buckets for documents. Verify in Dashboard → Storage that policies exist. Uploads are validated client-side (type, size) and by bucket limits.

## 4. Edge Functions
```bash
cp supabase/.env.functions.example supabase/.env.functions   # fill in; never commit
supabase secrets set --env-file supabase/.env.functions
supabase functions deploy            # all functions
```
`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` are injected automatically.
**Production must set `PAYMENT_SANDBOX_ENABLED=false`.**

Schedule hold expiry (every minute) with pg_cron or an external cron calling `expire-holds` with header `x-cron-secret: $CRON_SECRET`:
```sql
select cron.schedule('expire-holds','* * * * *', $$ select expire_inventory_holds(); $$);
```
(The RPC alone is sufficient; the function additionally sends notifications.)

## 5. Frontend
Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SITE_URL` at build time, then `npm run seo:generate && npm run build` and host `dist/` on any static host (Netlify, Vercel, Cloudflare Pages, S3+CDN). Configure an SPA fallback (`/* → /index.html`).

## 6. Smoke test after deploy
Register → book a stay with the sandbox (if enabled on a staging project) → confirm → cancel → refund approval as a second staff user. Check Admin → Settings → Audit log.

## Vercel + GitHub
See the repository README / the steps in `vercel.json`: import the GitHub repo in Vercel (framework Vite), set `VITE_SITE_URL`, optionally `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, and deploy. `vercel.json` already provides the SPA fallback and caching headers.
