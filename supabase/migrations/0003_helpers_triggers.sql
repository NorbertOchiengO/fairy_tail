-- Fairy Tail — 0003: permission helpers, auth→profile trigger, booking status guard + history.

-- ── Permission helpers (SECURITY DEFINER so they can read role tables regardless of caller RLS) ──
create or replace function has_permission(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from user_roles ur
    join role_permissions rp on rp.role = ur.role
    where ur.user_id = auth.uid() and rp.permission = p
  );
$$;
create or replace function has_role(r app_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role = r);
$$;
create or replace function is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid());
$$;
-- Does the caller own the booking, or hold bookings.read?
create or replace function can_read_booking(p_booking uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from bookings b where b.id = p_booking and b.user_id is not null and b.user_id = auth.uid())
      or has_permission('bookings.read');
$$;

-- ── New auth user ⇒ profile ──────────────────────────────────────────────────
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, phone)
  values (new.id, coalesce(new.email, ''), nullif(new.raw_user_meta_data->>'full_name', ''), nullif(new.raw_user_meta_data->>'phone', ''))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- ── Booking status machine (mirror of supabase/functions/_shared/status.ts BOOKING_TRANSITIONS) ──
create or replace function booking_transition_allowed(f booking_status, t booking_status) returns boolean
language sql immutable as $$
  select case f
    when 'pending'          then t in ('awaiting_payment','confirmed','cancelled','expired')
    when 'awaiting_payment' then t in ('confirmed','partially_paid','cancelled','expired')
    when 'partially_paid'   then t in ('confirmed','completed','cancelled')
    when 'confirmed'        then t in ('completed','cancelled','refund_pending')
    when 'completed'        then t in ('refund_pending')
    when 'cancelled'        then t in ('refund_pending','refunded')
    when 'refund_pending'   then t in ('refunded','cancelled')
    else false
  end;
$$;

create or replace function bookings_guard_status() returns trigger language plpgsql as $$
begin
  if new.status is distinct from old.status and not booking_transition_allowed(old.status, new.status) then
    raise exception using errcode = 'FT002', message = format('illegal_transition: %s -> %s', old.status, new.status);
  end if;
  return new;
end $$;
create trigger trg_bookings_guard_status before update of status on bookings for each row execute function bookings_guard_status();

create or replace function bookings_record_history() returns trigger language plpgsql security definer set search_path = public as $$
declare v_actor uuid := coalesce(nullif(current_setting('app.actor', true), '')::uuid, auth.uid());
begin
  if tg_op = 'INSERT' then
    insert into booking_status_history (booking_id, from_status, to_status, note, changed_by)
    values (new.id, null, new.status, coalesce(nullif(current_setting('app.status_note', true), ''), 'Booking created'), v_actor);
  elsif new.status is distinct from old.status then
    insert into booking_status_history (booking_id, from_status, to_status, note, changed_by)
    values (new.id, old.status, new.status, nullif(current_setting('app.status_note', true), ''), v_actor);
  end if;
  return null;
end $$;
create trigger trg_bookings_history after insert or update of status on bookings for each row execute function bookings_record_history();

-- Customers/anon can never move a booking or its money columns directly (writes go through RPCs); defence in depth:
create or replace function prevent_booking_money_tamper() returns trigger language plpgsql as $$
begin
  if current_user in ('anon','authenticated') then
    raise exception using errcode = '42501', message = 'bookings are read-only for this role';
  end if;
  return new;
end $$;
create trigger trg_bookings_no_direct_writes before insert or update or delete on bookings for each row execute function prevent_booking_money_tamper();
