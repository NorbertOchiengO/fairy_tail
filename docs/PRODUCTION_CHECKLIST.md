# Outstanding before production

**Content & legal**
- [ ] Replace all demonstration copy, prices, reviews and generated art with real, rights-cleared content. Real photography via Admin → upload.
- [ ] Turn off the demo banner (Settings → Business) only when no demo content remains.
- [ ] Real privacy, terms and cancellation policies (Admin → Content → Policies) reviewed by a lawyer; cookie notice if you add analytics.
- [ ] Business address, phone, map coordinates, legal name, tax registration / rates (Settings → Pricing).

**Infrastructure**
- [ ] Hosted Supabase project; migrations applied; **no demo seed**; first super admin via `bootstrap_super_admin`.
- [ ] Edge Functions deployed and exercised (never run on Deno in this repo's tests).
- [ ] Custom SMTP; email templates; (optional) SMS/WhatsApp provider. Until configured, notifications are recorded as *not sent*.
- [ ] Cron for `expire_inventory_holds`; backups / PITR enabled; monitoring and error tracking.
- [ ] Storage buckets verified; image size/type limits reviewed.

**Payments**
- [ ] `PAYMENT_SANDBOX_ENABLED=false`; sandbox provider disabled in Settings.
- [ ] M-Pesa Daraja credentials, callback URL, IP allow-list, sandbox → production approval; tested end to end.
- [ ] Card gateway adapter implemented and tested (if offered); PCI scope kept to hosted fields/pages.
- [ ] Refund and reconciliation procedures rehearsed with finance.

**Security & quality**
- [ ] Rate limiting / bot protection on public forms and auth (Supabase + CDN/WAF; the forms only have a honeypot).
- [ ] Review RLS with a second pair of eyes; add Postgres tests for any custom changes.
- [ ] Penetration test; dependency audit (`npm audit`).
- [ ] Accessibility audit with real assistive tech; performance budget on real hardware.
- [ ] Remove demo accounts (`*@demo.fairytail.test`) — demo mode only, but never create them in production.
