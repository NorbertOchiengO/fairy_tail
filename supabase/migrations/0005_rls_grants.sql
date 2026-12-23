-- Fairy Tail — 0005: Row Level Security + least-privilege grants. RLS is the security boundary; the frontend's
-- role checks only hide controls. service_role bypasses RLS (Edge Functions). See docs/DATABASE.md for the matrix.

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- ── Grants: start from nothing, add back what RLS then filters ────────────────
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;

grant select on amenities, cancellation_policies, extras, accommodation_categories, accommodations, accommodation_amenities, accommodation_images,
  rate_plans, seasonal_rates, experience_categories, experiences, experience_sessions, experience_images, packages, package_items, package_departures,
  package_images, events, galleries, gallery_images, faqs, menus, menu_items, site_content, business_settings, promotions, reviews to anon, authenticated;
grant insert on enquiries, event_enquiries, dining_reservations to anon, authenticated;

-- authenticated: broad table privileges, always narrowed by the policies below.
grant select, insert, update, delete on profiles, user_roles, favourites, reviews, accommodations, accommodation_categories, accommodation_amenities, accommodation_units, unit_blocks, accommodation_images,
  rate_plans, seasonal_rates, amenities, cancellation_policies, extras, experience_categories, experiences, experience_sessions, experience_images, packages, package_items, package_departures, package_images,
  events, galleries, gallery_images, faqs, menus, menu_items, site_content, business_settings, promotions to authenticated;
grant select, update on event_enquiries, enquiries, dining_reservations to authenticated;
grant select on role_permissions, bookings, booking_items, booking_guests, booking_status_history, payments, refunds, payment_attempts, payment_webhook_events,
  inventory_holds, audit_logs, promotion_redemptions, notifications to authenticated;
revoke update on profiles from authenticated; grant update (full_name, phone, country, avatar_path, marketing_opt_in) on profiles to authenticated;
grant update (read_at) on notifications to authenticated;
-- the guest-token hash must never be readable through the API
revoke select on bookings from authenticated;
do $$
declare cols text;
begin
  select string_agg(quote_ident(column_name), ', ') into cols from information_schema.columns where table_schema = 'public' and table_name = 'bookings' and column_name <> 'access_token_hash';
  execute format('grant select (%s) on bookings to authenticated', cols);
end $$;
-- reviews: anon may only read; the insert/update grants above are authenticated-only and RLS-constrained.
revoke insert, update, delete on reviews from anon;

-- ── Identity ─────────────────────────────────────────────────────────────────
create policy profiles_select on profiles for select to authenticated using (id = auth.uid() or has_permission('customers.read') or has_permission('staff.manage'));
create policy profiles_update_own on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- user_roles: only staff.manage (super_admin) may write; nobody else can grant roles (incl. themselves).
create policy user_roles_select on user_roles for select to authenticated using (user_id = auth.uid() or has_permission('staff.manage'));
create policy user_roles_write on user_roles for all to authenticated using (has_permission('staff.manage')) with check (has_permission('staff.manage'));
create policy role_permissions_select on role_permissions for select to authenticated using (is_staff());

-- ── Public catalogue (published only) + staff management ─────────────────────
-- Helper macro-style loop: published public read, staff write via a permission.
do $$
declare r record;
begin
  for r in select * from (values
    ('amenities','true','catalogue.write'), ('cancellation_policies','true','catalogue.write'), ('extras','active','catalogue.write'),
    ('accommodation_categories','true','catalogue.write'), ('accommodations',$q$status = 'published'$q$,'catalogue.write'),
    ('accommodation_amenities',$q$exists (select 1 from accommodations x where x.id = accommodation_id and x.status = 'published')$q$,'catalogue.write'),
    ('accommodation_images',$q$exists (select 1 from accommodations x where x.id = accommodation_id and x.status = 'published')$q$,'catalogue.write'),
    ('rate_plans',$q$active and exists (select 1 from accommodations x where x.id = accommodation_id and x.status = 'published')$q$,'catalogue.write'),
    ('seasonal_rates',$q$exists (select 1 from rate_plans rp join accommodations x on x.id = rp.accommodation_id where rp.id = rate_plan_id and x.status = 'published')$q$,'catalogue.write'),
    ('experience_categories','true','catalogue.write'), ('experiences',$q$status = 'published'$q$,'catalogue.write'),
    ('experience_sessions',$q$exists (select 1 from experiences x where x.id = experience_id and x.status = 'published')$q$,'catalogue.write'),
    ('experience_images',$q$exists (select 1 from experiences x where x.id = experience_id and x.status = 'published')$q$,'catalogue.write'),
    ('packages',$q$status = 'published'$q$,'catalogue.write'),
    ('package_items',$q$exists (select 1 from packages x where x.id = package_id and x.status = 'published')$q$,'catalogue.write'),
    ('package_departures',$q$exists (select 1 from packages x where x.id = package_id and x.status = 'published')$q$,'catalogue.write'),
    ('package_images',$q$exists (select 1 from packages x where x.id = package_id and x.status = 'published')$q$,'catalogue.write'),
    ('events',$q$status = 'published'$q$,'catalogue.write'),
    ('galleries','true','content.write'), ('gallery_images',$q$status = 'published'$q$,'content.write'),
    ('faqs',$q$status = 'published'$q$,'content.write'), ('menus',$q$status = 'published'$q$,'content.write'),
    ('menu_items',$q$exists (select 1 from menus m where m.id = menu_id and m.status = 'published')$q$,'content.write'),
    ('site_content',$q$status = 'published'$q$,'content.write')
  ) as v(tbl, pub, perm) loop
    execute format('create policy %I on %I for select to anon, authenticated using (%s)', r.tbl || '_public_read', r.tbl, r.pub);
    execute format('create policy %I on %I for all to authenticated using (has_permission(%L)) with check (has_permission(%L))', r.tbl || '_staff_all', r.tbl, r.perm, r.perm);
  end loop;
end $$;

-- Units & blocks are not public; readable by anyone who manages bookings or the catalogue.
create policy units_staff_read on accommodation_units for select to authenticated using (has_permission('bookings.read') or has_permission('catalogue.write'));
create policy units_staff_write on accommodation_units for all to authenticated using (has_permission('catalogue.write')) with check (has_permission('catalogue.write'));
create policy blocks_staff_read on unit_blocks for select to authenticated using (has_permission('bookings.read') or has_permission('catalogue.write'));
create policy blocks_staff_write on unit_blocks for all to authenticated using (has_permission('catalogue.write')) with check (has_permission('catalogue.write'));

-- ── Promotions: only banner promotions are public (codes of private promos are not enumerable) ──
create policy promotions_public_banner on promotions for select to anon, authenticated using (active and show_banner);
create policy promotions_staff_all on promotions for all to authenticated using (has_permission('promotions.manage')) with check (has_permission('promotions.manage'));
create policy redemptions_staff_read on promotion_redemptions for select to authenticated using (has_permission('promotions.manage') or has_permission('reports.read'));

-- ── Settings: pricing/business/seo are public; everything else needs settings.manage ──
drop policy if exists site_content_public_read on site_content;
create policy site_content_public_read on site_content for select to anon, authenticated using (status = 'published');
create policy settings_public_read on business_settings for select to anon, authenticated using (key in ('pricing','business','seo'));
create policy settings_staff_read on business_settings for select to authenticated using (has_permission('settings.manage') or (key = 'payments' and has_permission('payments.read')));
create policy settings_staff_write on business_settings for all to authenticated using (has_permission('settings.manage')) with check (has_permission('settings.manage'));

-- ── Bookings & money: owner read / staff read. NO write policies — all writes go through RPCs & Edge Functions. ──
-- Guest bookings (user_id is null) are intentionally unreadable via PostgREST; they are served by the get-booking function with a token.
create policy bookings_read on bookings for select to authenticated using ((user_id is not null and user_id = auth.uid()) or has_permission('bookings.read'));
create policy booking_items_read on booking_items for select to authenticated using (can_read_booking(booking_id));
create policy booking_guests_read on booking_guests for select to authenticated using (can_read_booking(booking_id));
create policy booking_history_read on booking_status_history for select to authenticated using (can_read_booking(booking_id));
create policy holds_staff_read on inventory_holds for select to authenticated using (has_permission('bookings.read'));
create policy payments_read on payments for select to authenticated using ((exists (select 1 from bookings b where b.id = booking_id and b.user_id is not null and b.user_id = auth.uid())) or has_permission('payments.read'));
create policy refunds_read on refunds for select to authenticated using ((exists (select 1 from bookings b where b.id = booking_id and b.user_id is not null and b.user_id = auth.uid())) or has_permission('payments.read'));
create policy payment_attempts_staff on payment_attempts for select to authenticated using (has_permission('payments.read'));
create policy webhook_events_staff on payment_webhook_events for select to authenticated using (has_permission('payments.read'));
create policy audit_logs_read on audit_logs for select to authenticated using (has_permission('staff.manage') or has_permission('reports.read'));

-- ── Customer-owned data ──────────────────────────────────────────────────────
create policy favourites_own on favourites for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy reviews_public_read on reviews for select to anon, authenticated using (status = 'published');
create policy reviews_own_read on reviews for select to authenticated using (user_id = auth.uid() or has_permission('content.write'));
create policy reviews_insert_own on reviews for insert to authenticated with check (
  user_id = auth.uid() and status = 'pending'
  and exists (select 1 from bookings b where b.id = booking_id and b.user_id = auth.uid() and b.status = 'completed'));
create policy reviews_moderate on reviews for update to authenticated using (has_permission('content.write')) with check (has_permission('content.write'));
create policy reviews_delete on reviews for delete to authenticated using (has_permission('content.write') or (user_id = auth.uid() and status = 'pending'));
create policy notifications_read on notifications for select to authenticated using ((audience = 'user' and user_id = auth.uid()) or (audience = 'staff' and has_permission('bookings.read')));
create policy notifications_mark_read on notifications for update to authenticated using ((audience = 'user' and user_id = auth.uid()) or (audience = 'staff' and has_permission('bookings.read')))
  with check ((audience = 'user' and user_id = auth.uid()) or (audience = 'staff' and has_permission('bookings.read')));

-- ── Public forms: insert only (status forced), staff manage ──────────────────
create policy enquiries_insert on enquiries for insert to anon, authenticated with check (status = 'new' and handled_by is null);
create policy enquiries_staff on enquiries for select to authenticated using (has_permission('enquiries.manage'));
create policy enquiries_staff_update on enquiries for update to authenticated using (has_permission('enquiries.manage')) with check (has_permission('enquiries.manage'));
create policy event_enq_insert on event_enquiries for insert to anon, authenticated with check (status = 'new' and assigned_to is null);
create policy event_enq_staff on event_enquiries for select to authenticated using (has_permission('enquiries.manage'));
create policy event_enq_staff_update on event_enquiries for update to authenticated using (has_permission('enquiries.manage')) with check (has_permission('enquiries.manage'));
create policy dining_insert on dining_reservations for insert to anon, authenticated with check (status = 'requested' and (user_id is null or user_id = auth.uid()));
create policy dining_read on dining_reservations for select to authenticated using (user_id = auth.uid() or has_permission('enquiries.manage'));
create policy dining_staff_update on dining_reservations for update to authenticated using (has_permission('enquiries.manage')) with check (has_permission('enquiries.manage'));
