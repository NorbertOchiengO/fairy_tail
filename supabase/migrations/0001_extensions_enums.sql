-- Fairy Tail — 0001: extensions, enums, shared trigger helpers.
-- All money columns are bigint MINOR units (KES cents). Dates are `date`, instants are `timestamptz`.

create extension if not exists btree_gist;   -- needed for the inventory exclusion constraint (uuid WITH =, daterange WITH &&)

create type app_role as enum ('super_admin','resort_manager','reservations_officer','finance_officer','content_manager');
create type content_status as enum ('draft','published','archived');
create type booking_category as enum ('accommodation','experience','package');
create type booking_status as enum ('pending','awaiting_payment','confirmed','partially_paid','completed','cancelled','expired','refund_pending','refunded');
create type payment_status as enum ('unpaid','pending','partially_paid','paid','failed','refund_pending','partially_refunded','refunded');
create type transaction_status as enum ('pending','succeeded','failed','expired','cancelled');
create type refund_status as enum ('requested','approved','processing','completed','failed','rejected');

create or replace function set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
