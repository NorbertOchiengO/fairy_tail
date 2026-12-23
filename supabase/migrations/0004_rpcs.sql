-- Fairy Tail — 0004: transactional RPCs. EXECUTE is revoked from anon/authenticated for everything except
-- accommodation_calendar; Edge Functions call these with the service role after server-side pricing/validation.
-- Error codes: FT001 unavailable · FT002 illegal status transition · FT003 invalid request · FT004 not found.

create or replace function release_booking_inventory(p_booking uuid, p_to text default 'released') returns void
language plpgsql security definer set search_path = public as $$
declare h record;
begin
  if p_to not in ('released','expired') then raise exception using errcode='FT003', message='invalid_request: bad release status'; end if;
  for h in select * from inventory_holds where booking_id = p_booking and status in ('active','converted') for update loop
    if h.kind = 'session' then
      update experience_sessions set reserved_count = greatest(0, reserved_count - h.quantity) where id = h.session_id;
    elsif h.kind = 'departure' then
      update package_departures set seats_reserved = greatest(0, seats_reserved - h.quantity) where id = h.departure_id;
    end if;
    update inventory_holds set status = p_to where id = h.id;
  end loop;
end $$;

-- Expire unpaid bookings whose hold window elapsed; frees units / session seats / departure seats.
create or replace function expire_inventory_holds() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select id from bookings where status = 'awaiting_payment' and hold_expires_at is not null and hold_expires_at < now() order by id for update skip locked loop
    perform release_booking_inventory(r.id, 'expired');
    perform set_config('app.status_note', 'Payment window elapsed', true);
    update bookings set status = 'expired', hold_expires_at = null where id = r.id;
    update payments set status = 'expired' where booking_id = r.id and status = 'pending';
    perform set_config('app.status_note', '', true);
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function create_booking_with_holds(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  b jsonb := p->'booking';
  v_id uuid := gen_random_uuid();
  v_cat booking_category := (b->>'category')::booking_category;
  v_exp timestamptz := now() + make_interval(mins => coalesce((b->>'hold_minutes')::int, 30));
  a jsonb; v_rooms int; v_ci date; v_co date; v_units uuid[] := '{}'; v_unit uuid;
  v_qty int; v_cap int; v_res int; v_status text; v_closes date; v_row jsonb; g jsonb; v_bk bookings;
begin
  perform expire_inventory_holds();
  if v_cat = 'accommodation' then
    a := p->'accommodation';
    v_rooms := (a->>'rooms')::int; v_ci := (a->>'check_in')::date; v_co := (a->>'check_out')::date;
    if v_rooms is null or v_rooms < 1 or v_co <= v_ci then raise exception using errcode='FT003', message='invalid_request: bad stay'; end if;
    -- Lock every unit of this accommodation (serialises competing bookings), then pick free ones.
    for v_unit in select u.id from accommodation_units u where u.accommodation_id = (a->>'accommodation_id')::uuid and u.status = 'active' order by u.id for update loop
      exit when coalesce(array_length(v_units, 1), 0) >= v_rooms;
      if not exists (select 1 from unit_blocks ub where ub.unit_id = v_unit and daterange(ub.start_date, ub.end_date, '[)') && daterange(v_ci, v_co, '[)'))
         and not exists (select 1 from inventory_holds h where h.unit_id = v_unit and h.kind = 'unit' and h.status in ('active','converted')
                         and (h.status = 'converted' or h.expires_at is null or h.expires_at > now())
                         and daterange(h.start_date, h.end_date, '[)') && daterange(v_ci, v_co, '[)'))
      then v_units := v_units || v_unit; end if;
    end loop;
    if coalesce(array_length(v_units, 1), 0) < v_rooms then raise exception using errcode='FT001', message='unavailable: not enough free rooms for those dates'; end if;
  elsif v_cat = 'experience' then
    a := p->'experience'; v_qty := (a->>'quantity')::int;
    select capacity, reserved_count, status into v_cap, v_res, v_status from experience_sessions where id = (a->>'session_id')::uuid for update;
    if not found or v_status <> 'open' then raise exception using errcode='FT001', message='unavailable: session is not open'; end if;
    if v_qty is null or v_qty < 1 or v_res + v_qty > v_cap then raise exception using errcode='FT001', message=format('unavailable: only %s space(s) left', greatest(v_cap - v_res, 0)); end if;
  else
    a := p->'package'; v_qty := (a->>'quantity')::int;
    select seats_total, seats_reserved, status, booking_closes_on into v_cap, v_res, v_status, v_closes from package_departures where id = (a->>'departure_id')::uuid for update;
    if not found or v_status <> 'open' or (v_closes is not null and v_closes < current_date) then raise exception using errcode='FT001', message='unavailable: departure is not open'; end if;
    if v_qty is null or v_qty < 1 or v_res + v_qty > v_cap then raise exception using errcode='FT001', message=format('unavailable: only %s seat(s) left', greatest(v_cap - v_res, 0)); end if;
  end if;

  insert into bookings (id, reference, user_id, category, status, payment_status, guest_name, guest_email, guest_phone, currency,
      subtotal_minor, discount_minor, service_charge_minor, tax_minor, total_minor, deposit_minor, promotion_id, promo_code,
      special_requests, price_breakdown, start_date, end_date, hold_expires_at, access_token_hash)
  values (v_id, b->>'reference', nullif(b->>'user_id','')::uuid, v_cat, 'pending', 'unpaid', b->>'guest_name', lower(b->>'guest_email'), nullif(b->>'guest_phone',''), coalesce(b->>'currency','KES'),
      (b->>'subtotal_minor')::bigint, (b->>'discount_minor')::bigint, (b->>'service_charge_minor')::bigint, (b->>'tax_minor')::bigint, (b->>'total_minor')::bigint, (b->>'deposit_minor')::bigint,
      nullif(b->>'promotion_id','')::uuid, nullif(b->>'promo_code',''), nullif(b->>'special_requests',''), b->'price_breakdown',
      nullif(b->>'start_date','')::date, nullif(b->>'end_date','')::date, v_exp, nullif(b->>'access_token_hash',''));
  perform set_config('app.status_note', 'Inventory held pending payment', true);
  update bookings set status = 'awaiting_payment' where id = v_id;
  perform set_config('app.status_note', '', true);

  begin
    if v_cat = 'accommodation' then
      foreach v_unit in array v_units loop
        insert into inventory_holds (booking_id, kind, unit_id, start_date, end_date, quantity, status, expires_at) values (v_id, 'unit', v_unit, v_ci, v_co, 1, 'active', v_exp);
        insert into booking_items (booking_id, kind, accommodation_id, unit_id, start_date, end_date, quantity, adults, children, unit_price_minor, total_minor, description)
        values (v_id, 'accommodation_unit', (a->>'accommodation_id')::uuid, v_unit, v_ci, v_co, 1,
                case when v_unit = v_units[1] then (a->>'adults')::int else 0 end, case when v_unit = v_units[1] then (a->>'children')::int else 0 end,
                (a->>'per_room_total_minor')::bigint, (a->>'per_room_total_minor')::bigint, coalesce(a->>'description', 'Accommodation'));
      end loop;
    elsif v_cat = 'experience' then
      update experience_sessions set reserved_count = reserved_count + v_qty where id = (a->>'session_id')::uuid;
      insert into inventory_holds (booking_id, kind, session_id, start_date, quantity, status, expires_at) values (v_id, 'session', (a->>'session_id')::uuid, nullif(b->>'start_date','')::date, v_qty, 'active', v_exp);
      insert into booking_items (booking_id, kind, experience_id, session_id, start_date, quantity, adults, children, unit_price_minor, total_minor, description)
      values (v_id, 'experience_session', (a->>'experience_id')::uuid, (a->>'session_id')::uuid, nullif(b->>'start_date','')::date, v_qty, (a->>'adults')::int, (a->>'children')::int, (a->>'unit_price_minor')::bigint, (a->>'total_minor')::bigint, coalesce(a->>'description','Experience'));
    else
      update package_departures set seats_reserved = seats_reserved + v_qty where id = (a->>'departure_id')::uuid;
      insert into inventory_holds (booking_id, kind, departure_id, start_date, end_date, quantity, status, expires_at) values (v_id, 'departure', (a->>'departure_id')::uuid, nullif(b->>'start_date','')::date, nullif(b->>'end_date','')::date, v_qty, 'active', v_exp);
      insert into booking_items (booking_id, kind, package_id, departure_id, start_date, end_date, quantity, adults, children, unit_price_minor, total_minor, description)
      values (v_id, 'package_departure', (a->>'package_id')::uuid, (a->>'departure_id')::uuid, nullif(b->>'start_date','')::date, nullif(b->>'end_date','')::date, v_qty, (a->>'adults')::int, (a->>'children')::int, (a->>'unit_price_minor')::bigint, (a->>'total_minor')::bigint, coalesce(a->>'description','Package'));
    end if;
  exception when exclusion_violation then
    raise exception using errcode='FT001', message='unavailable: those dates were just taken';
  end;

  for g in select * from jsonb_array_elements(coalesce(p->'guests', '[]'::jsonb)) loop
    insert into booking_guests (booking_id, full_name, age_group, is_lead, email, phone) values (v_id, g->>'full_name', coalesce(g->>'age_group','adult'), coalesce((g->>'is_lead')::boolean, false), nullif(g->>'email',''), nullif(g->>'phone',''));
  end loop;
  insert into notifications (audience, type, title, body, data) values ('staff', 'booking.created', 'New booking ' || (b->>'reference'), (b->>'guest_name') || ' · ' || v_cat, jsonb_build_object('reference', b->>'reference')) ;
  select * into v_bk from bookings where id = v_id;
  return jsonb_build_object('booking', to_jsonb(v_bk) - 'access_token_hash');
end $$;

-- Idempotent: a payment already succeeded/failed returns {duplicate:true} and changes nothing.
create or replace function apply_payment_result(p_payment uuid, p_status text, p_provider_ref text default null, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p payments; b bookings; v_paid bigint; v_refunded bigint; v_target booking_status; v_pay payment_status; v_late boolean := false;
begin
  if p_status not in ('succeeded','failed','expired','cancelled') then raise exception using errcode='FT003', message='invalid_request: bad status'; end if;
  select * into p from payments where id = p_payment for update;
  if not found then raise exception using errcode='FT004', message='not_found: payment'; end if;
  if p.status in ('succeeded','failed') then return jsonb_build_object('duplicate', true, 'status', p.status); end if;
  if p.status in ('expired','cancelled') and p_status <> 'succeeded' then return jsonb_build_object('duplicate', true, 'status', p.status); end if;
  select * into b from bookings where id = p.booking_id for update;

  if p_status <> 'succeeded' then
    update payments set status = p_status::transaction_status, failure_reason = coalesce(p_reason, failure_reason), provider_reference = coalesce(p_provider_ref, provider_reference) where id = p.id;
    update bookings set payment_status = case when amount_paid_minor > 0 then 'partially_paid'::payment_status when p_status = 'failed' then 'failed'::payment_status else 'unpaid'::payment_status end where id = b.id;
    if p_status = 'failed' then
      insert into notifications (user_id, audience, type, title, body, data) values (b.user_id, case when b.user_id is null then 'staff' else 'user' end, 'payment.failed', 'Payment failed', 'A payment for ' || b.reference || ' did not go through.', jsonb_build_object('reference', b.reference));
    end if;
    return jsonb_build_object('duplicate', false, 'status', p_status);
  end if;

  update payments set status = 'succeeded', paid_at = now(), failure_reason = null, provider_reference = coalesce(p_provider_ref, provider_reference) where id = p.id;
  select coalesce(sum(amount_minor), 0) into v_paid from payments where booking_id = b.id and status = 'succeeded';
  select coalesce(sum(amount_minor), 0) into v_refunded from refunds where booking_id = b.id and status = 'completed';
  v_pay := case when v_refunded > 0 and v_refunded >= v_paid then 'refunded' when v_refunded > 0 then 'partially_refunded'
                when v_paid >= b.total_minor then 'paid' when v_paid > 0 then 'partially_paid' else 'unpaid' end;

  if b.status in ('awaiting_payment','partially_paid') then
    v_target := case when v_paid >= b.total_minor then 'confirmed' else 'partially_paid' end;
    perform set_config('app.status_note', 'Payment ' || p.kind || ' received', true);
    update bookings set amount_paid_minor = v_paid, amount_refunded_minor = v_refunded, payment_status = v_pay, status = v_target, hold_expires_at = null, confirmed_at = coalesce(confirmed_at, now()) where id = b.id;
    perform set_config('app.status_note', '', true);
    update inventory_holds set status = 'converted', expires_at = null where booking_id = b.id and status = 'active';
    if b.promotion_id is not null and not exists (select 1 from promotion_redemptions where booking_id = b.id) then
      insert into promotion_redemptions (promotion_id, booking_id, user_id, discount_minor) values (b.promotion_id, b.id, b.user_id, b.discount_minor);
      update promotions set redemption_count = redemption_count + 1 where id = b.promotion_id;
    end if;
    insert into notifications (user_id, audience, type, title, body, data) values (b.user_id, case when b.user_id is null then 'staff' else 'user' end, 'booking.confirmed', 'Booking ' || case when v_target = 'confirmed' then 'confirmed' else 'secured' end, 'Your booking ' || b.reference || ' is ' || case when v_target = 'confirmed' then 'confirmed.' else 'secured with your deposit.' end, jsonb_build_object('reference', b.reference));
  elsif b.status in ('confirmed','completed') then
    update bookings set amount_paid_minor = v_paid, amount_refunded_minor = v_refunded, payment_status = v_pay where id = b.id;
  else
    v_late := true; -- booking expired/cancelled/refunded: money arrived but inventory is NOT re-allocated
    update bookings set amount_paid_minor = v_paid, amount_refunded_minor = v_refunded, payment_status = v_pay where id = b.id;
    insert into notifications (audience, type, title, body, data) values ('staff', 'payment.received_after_expiry', 'Payment after expiry: ' || b.reference, 'A payment arrived for a ' || b.status || ' booking. Review for manual allocation or refund.', jsonb_build_object('reference', b.reference));
  end if;
  insert into notifications (audience, type, title, body, data) values ('staff', 'payment.received', 'Payment received: ' || b.reference, b.guest_name || ' paid ' || (p.amount_minor / 100.0)::text || ' ' || p.currency, jsonb_build_object('reference', b.reference));
  return jsonb_build_object('duplicate', false, 'status', 'succeeded', 'late', v_late, 'booking_id', b.id);
end $$;

create or replace function confirm_booking(p_booking uuid, p_actor uuid, p_note text default null) returns bookings
language plpgsql security definer set search_path = public as $$
declare b bookings;
begin
  select * into b from bookings where id = p_booking for update;
  if not found then raise exception using errcode='FT004', message='not_found: booking'; end if;
  perform set_config('app.actor', coalesce(p_actor::text, ''), true);
  perform set_config('app.status_note', coalesce(p_note, 'Confirmed by staff'), true);
  update bookings set status = 'confirmed', confirmed_at = coalesce(confirmed_at, now()), hold_expires_at = null where id = p_booking returning * into b;
  update inventory_holds set status = 'converted', expires_at = null where booking_id = p_booking and status = 'active';
  perform set_config('app.status_note', '', true); perform set_config('app.actor', '', true);
  return b;
end $$;

-- Cancels a booking, releases inventory and (optionally) opens a refund request for the latest successful payment.
create or replace function cancel_booking(p_booking uuid, p_reason text, p_actor uuid, p_refund_minor bigint default 0) returns bookings
language plpgsql security definer set search_path = public as $$
declare b bookings; pay payments; v_already bigint; v_amt bigint;
begin
  select * into b from bookings where id = p_booking for update;
  if not found then raise exception using errcode='FT004', message='not_found: booking'; end if;
  if b.status in ('cancelled','expired','refunded','refund_pending') then raise exception using errcode='FT002', message='illegal_transition: booking is already ' || b.status; end if;
  perform set_config('app.actor', coalesce(p_actor::text, ''), true);
  perform release_booking_inventory(p_booking, 'released');
  perform set_config('app.status_note', p_reason, true);
  update bookings set status = 'cancelled', cancelled_at = now(), cancellation_reason = p_reason, hold_expires_at = null where id = p_booking returning * into b;
  if p_refund_minor > 0 then
    select * into pay from payments where booking_id = p_booking and status = 'succeeded' order by paid_at desc limit 1;
    if found then
      select coalesce(sum(amount_minor), 0) into v_already from refunds where payment_id = pay.id and status not in ('rejected','failed');
      v_amt := least(p_refund_minor, pay.amount_minor - v_already);
      if v_amt > 0 then
        insert into refunds (payment_id, booking_id, amount_minor, currency, reason, status, requested_by) values (pay.id, p_booking, v_amt, pay.currency, p_reason, 'requested', p_actor);
        perform set_config('app.status_note', 'Refund requested', true);
        update bookings set status = 'refund_pending', payment_status = 'refund_pending' where id = p_booking returning * into b;
      end if;
    end if;
  end if;
  insert into notifications (user_id, audience, type, title, body, data) values (b.user_id, case when b.user_id is null then 'staff' else 'user' end, 'booking.cancelled', 'Booking cancelled', 'Booking ' || b.reference || ' has been cancelled.', jsonb_build_object('reference', b.reference));
  insert into notifications (audience, type, title, body, data) values ('staff', 'booking.cancelled', 'Booking cancelled: ' || b.reference, coalesce(p_reason, ''), jsonb_build_object('reference', b.reference));
  perform set_config('app.status_note', '', true); perform set_config('app.actor', '', true);
  return b;
end $$;

-- Marks an approved/processing refund as completed (call ONLY after provider confirmation) and settles the booking.
create or replace function complete_refund(p_refund uuid, p_provider_ref text default null, p_actor uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r refunds; b bookings; v_refunded bigint; v_paid bigint; v_pending boolean; v_pay payment_status;
begin
  select * into r from refunds where id = p_refund for update;
  if not found then raise exception using errcode='FT004', message='not_found: refund'; end if;
  if r.status = 'completed' then return jsonb_build_object('duplicate', true); end if;
  if r.status not in ('approved','processing') then raise exception using errcode='FT003', message='invalid_request: refund is ' || r.status; end if;
  update refunds set status = 'completed', processed_at = now(), provider_reference = coalesce(p_provider_ref, provider_reference), failure_reason = null where id = p_refund;
  select * into b from bookings where id = r.booking_id for update;
  select coalesce(sum(amount_minor), 0) into v_refunded from refunds where booking_id = b.id and status = 'completed';
  select coalesce(sum(amount_minor), 0) into v_paid from payments where booking_id = b.id and status = 'succeeded';
  select exists (select 1 from refunds where booking_id = b.id and status in ('requested','approved','processing')) into v_pending;
  v_pay := case when v_pending then 'refund_pending' when v_refunded >= v_paid and v_paid > 0 then 'refunded' when v_refunded > 0 then 'partially_refunded' else 'paid' end;
  perform set_config('app.actor', coalesce(p_actor::text, ''), true);
  perform set_config('app.status_note', 'Refund completed', true);
  update bookings set amount_refunded_minor = v_refunded, payment_status = v_pay,
         status = case when status = 'refund_pending' and v_refunded >= v_paid then 'refunded'::booking_status
                       when status = 'refund_pending' and not v_pending then 'cancelled'::booking_status else status end
   where id = b.id;
  perform set_config('app.status_note', '', true); perform set_config('app.actor', '', true);
  insert into notifications (user_id, audience, type, title, body, data) values (b.user_id, case when b.user_id is null then 'staff' else 'user' end, 'refund.processed', 'Refund processed', 'Your refund for ' || b.reference || ' has been processed.', jsonb_build_object('reference', b.reference));
  return jsonb_build_object('duplicate', false);
end $$;

create or replace function publish_site_content(p_key text, p_actor uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare d site_content;
begin
  select * into d from site_content where key = p_key and status = 'draft';
  if not found then raise exception using errcode='FT004', message='not_found: no draft to publish'; end if;
  insert into site_content (key, status, content, updated_by, updated_at, published_at) values (p_key, 'published', d.content, p_actor, now(), now())
  on conflict (key, status) do update set content = excluded.content, updated_by = excluded.updated_by, updated_at = now(), published_at = now();
  delete from site_content where id = d.id;
end $$;

create or replace function bootstrap_super_admin(p_email text) returns void
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from profiles where lower(email) = lower(p_email);
  if v_id is null then raise exception using errcode='FT004', message='not_found: sign up with that email first, then re-run'; end if;
  insert into user_roles (user_id, role) values (v_id, 'super_admin') on conflict do nothing;
  insert into audit_logs (actor_id, action, entity, entity_id) values (null, 'staff.bootstrap_super_admin', 'user_roles', v_id::text);
end $$;

-- PUBLIC: free-unit count per night, no booking data exposed.
create or replace function accommodation_calendar(p_accommodation uuid, p_from date, p_to date) returns table (night date, free_units int)
language sql stable security definer set search_path = public as $$
  select d::date as night,
    (select count(*)::int from accommodation_units u
      where u.accommodation_id = p_accommodation and u.status = 'active'
        and not exists (select 1 from unit_blocks ub where ub.unit_id = u.id and ub.start_date <= d::date and ub.end_date > d::date)
        and not exists (select 1 from inventory_holds h where h.unit_id = u.id and h.kind = 'unit' and h.status in ('active','converted')
                        and (h.status = 'converted' or h.expires_at is null or h.expires_at > now())
                        and h.start_date <= d::date and h.end_date > d::date)) as free_units
  from generate_series(p_from::timestamp, (p_to - 1)::timestamp, interval '1 day') d
  where p_to > p_from and p_to - p_from <= 400
    and exists (select 1 from accommodations a where a.id = p_accommodation and a.status = 'published');
$$;

-- ── Lock the RPCs down: only the service role may run them (calendar is the public exception) ──
do $$
declare f text;
begin
  foreach f in array array[
    'release_booking_inventory(uuid,text)','expire_inventory_holds()','create_booking_with_holds(jsonb)','apply_payment_result(uuid,text,text,text)',
    'confirm_booking(uuid,uuid,text)','cancel_booking(uuid,text,uuid,bigint)','complete_refund(uuid,text,uuid)','publish_site_content(text,uuid)','bootstrap_super_admin(text)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
  revoke all on function accommodation_calendar(uuid,date,date) from public;
  grant execute on function accommodation_calendar(uuid,date,date) to anon, authenticated, service_role;
end $$;

-- ── Optional scheduling (Supabase enables pg_cron per project; skipped silently if unavailable) ──
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('ft-expire-holds', '* * * * *', 'select public.expire_inventory_holds()');
  end if;
exception when others then
  raise notice 'pg_cron not scheduled: %. Call the expire-holds Edge Function every minute instead.', sqlerrm;
end $$;
