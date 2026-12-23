-- Fairy Tail — 0002: tables. Mirrors src/types/db.ts exactly.

-- ── Identity & permissions ───────────────────────────────────────────────────
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  phone text,
  country text,
  avatar_path text,
  marketing_opt_in boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_email_key on profiles (lower(email));

create table user_roles (
  user_id uuid not null references profiles(id) on delete cascade,
  role app_role not null,
  granted_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);
create table role_permissions (
  role app_role not null,
  permission text not null,
  primary key (role, permission)
);

-- ── Shared catalogue ─────────────────────────────────────────────────────────
create table amenities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  icon text,
  group_name text,
  sort_order int not null default 0
);
create table cancellation_policies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  rules jsonb not null default '[]'::jsonb,   -- [{hours_before, refund_percent}]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table extras (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price_minor bigint not null check (price_minor >= 0),
  pricing_mode text not null check (pricing_mode in ('per_booking','per_person','per_night')),
  applies_to booking_category[] not null default '{}',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── Accommodation ────────────────────────────────────────────────────────────
create table accommodation_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  sort_order int not null default 0
);
create table accommodations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category_id uuid references accommodation_categories(id) on delete set null,
  name text not null,
  summary text not null default '',
  description text not null default '',
  max_guests int not null check (max_guests > 0),
  bedrooms int not null default 1,
  bed_configuration text,
  size_sqm numeric,
  facilities text[] not null default '{}',
  house_rules text[] not null default '{}',
  check_in_time text not null default '14:00' check (check_in_time ~ '^\d{2}:\d{2}$'),
  check_out_time text not null default '11:00' check (check_out_time ~ '^\d{2}:\d{2}$'),
  min_nights int not null default 1 check (min_nights >= 1),
  max_nights int check (max_nights is null or max_nights >= min_nights),
  cancellation_policy_id uuid references cancellation_policies(id) on delete set null,
  status content_status not null default 'draft',
  is_featured boolean not null default false,
  sort_order int not null default 0,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table accommodation_amenities (
  accommodation_id uuid not null references accommodations(id) on delete cascade,
  amenity_id uuid not null references amenities(id) on delete cascade,
  primary key (accommodation_id, amenity_id)
);
create table accommodation_units (
  id uuid primary key default gen_random_uuid(),
  accommodation_id uuid not null references accommodations(id) on delete cascade,
  code text not null,
  name text not null,
  status text not null default 'active' check (status in ('active','maintenance','retired')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (accommodation_id, code)
);
create table unit_blocks (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references accommodation_units(id) on delete cascade,
  start_date date not null,
  end_date date not null,                       -- exclusive
  reason text,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (end_date > start_date)
);
create table accommodation_images (
  id uuid primary key default gen_random_uuid(),
  accommodation_id uuid not null references accommodations(id) on delete cascade,
  storage_path text not null,
  alt text not null default '',
  sort_order int not null default 0,
  is_cover boolean not null default false,
  width int, height int,
  created_at timestamptz not null default now()
);
create table rate_plans (
  id uuid primary key default gen_random_uuid(),
  accommodation_id uuid not null references accommodations(id) on delete cascade,
  name text not null,
  base_rate_minor bigint not null check (base_rate_minor >= 0),
  weekend_rate_minor bigint check (weekend_rate_minor is null or weekend_rate_minor >= 0),
  extra_adult_minor bigint not null default 0 check (extra_adult_minor >= 0),
  extra_child_minor bigint not null default 0 check (extra_child_minor >= 0),
  included_guests int not null default 2 check (included_guests >= 1),
  is_default boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table seasonal_rates (
  id uuid primary key default gen_random_uuid(),
  rate_plan_id uuid not null references rate_plans(id) on delete cascade,
  name text not null,
  start_date date not null,
  end_date date not null,                       -- inclusive
  rate_minor bigint not null check (rate_minor >= 0),
  weekend_rate_minor bigint check (weekend_rate_minor is null or weekend_rate_minor >= 0),
  min_stay int check (min_stay is null or min_stay >= 1),
  priority int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- ── Experiences ──────────────────────────────────────────────────────────────
create table experience_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  sort_order int not null default 0
);
create table experiences (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category_id uuid references experience_categories(id) on delete set null,
  name text not null,
  summary text not null default '',
  description text not null default '',
  duration_minutes int not null check (duration_minutes > 0),
  location text not null default '',
  price_minor bigint not null check (price_minor >= 0),
  child_price_minor bigint check (child_price_minor is null or child_price_minor >= 0),
  min_participants int not null default 1 check (min_participants >= 1),
  max_participants int not null check (max_participants >= min_participants),
  min_age int check (min_age is null or min_age >= 0),
  includes text[] not null default '{}',
  requirements text[] not null default '{}',
  cancellation_policy_id uuid references cancellation_policies(id) on delete set null,
  status content_status not null default 'draft',
  is_featured boolean not null default false,
  sort_order int not null default 0,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table experience_sessions (
  id uuid primary key default gen_random_uuid(),
  experience_id uuid not null references experiences(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity int not null check (capacity > 0),
  reserved_count int not null default 0 check (reserved_count >= 0),
  price_override_minor bigint check (price_override_minor is null or price_override_minor >= 0),
  status text not null default 'open' check (status in ('open','closed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  constraint session_not_overbooked check (reserved_count <= capacity)
);
create table experience_images (
  id uuid primary key default gen_random_uuid(),
  experience_id uuid not null references experiences(id) on delete cascade,
  storage_path text not null,
  alt text not null default '',
  sort_order int not null default 0,
  is_cover boolean not null default false,
  width int, height int,
  created_at timestamptz not null default now()
);

-- ── Packages ─────────────────────────────────────────────────────────────────
create table packages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  package_type text not null check (package_type in ('weekend_getaway','romantic_escape','family_vacation','honeymoon','adventure','group_retreat','corporate','custom')),
  summary text not null default '',
  description text not null default '',
  duration_nights int not null check (duration_nights >= 0),
  price_per_person_minor bigint not null check (price_per_person_minor >= 0),
  child_price_minor bigint check (child_price_minor is null or child_price_minor >= 0),
  single_supplement_minor bigint not null default 0 check (single_supplement_minor >= 0),
  min_travellers int not null default 1 check (min_travellers >= 1),
  max_travellers int not null check (max_travellers >= min_travellers),
  inclusions text[] not null default '{}',
  exclusions text[] not null default '{}',
  booking_requirements text[] not null default '{}',
  cancellation_policy_id uuid references cancellation_policies(id) on delete set null,
  status content_status not null default 'draft',
  is_featured boolean not null default false,
  sort_order int not null default 0,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table package_items (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references packages(id) on delete cascade,
  day_number int not null check (day_number >= 1),
  title text not null,
  description text not null default '',
  kind text not null default 'other' check (kind in ('accommodation','experience','dining','transfer','other')),
  sort_order int not null default 0
);
create table package_departures (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references packages(id) on delete cascade,
  departs_on date not null,
  returns_on date not null,
  seats_total int not null check (seats_total > 0),
  seats_reserved int not null default 0 check (seats_reserved >= 0),
  price_override_minor bigint check (price_override_minor is null or price_override_minor >= 0),
  booking_closes_on date,
  status text not null default 'open' check (status in ('open','closed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (returns_on >= departs_on),
  constraint departure_not_oversold check (seats_reserved <= seats_total)
);
create table package_images (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references packages(id) on delete cascade,
  storage_path text not null,
  alt text not null default '',
  sort_order int not null default 0,
  is_cover boolean not null default false,
  width int, height int,
  created_at timestamptz not null default now()
);

-- ── Promotions ───────────────────────────────────────────────────────────────
create table promotions (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name text not null,
  description text,
  discount_type text not null check (discount_type in ('percent','fixed')),
  discount_value bigint not null check (discount_value >= 0),
  min_spend_minor bigint not null default 0 check (min_spend_minor >= 0),
  applies_to booking_category[] not null default '{}',
  valid_from date,
  valid_to date,
  max_redemptions int,
  redemption_count int not null default 0,
  per_user_limit int,
  active boolean not null default true,
  show_banner boolean not null default false,
  banner_text text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (discount_type <> 'percent' or discount_value <= 100)
);
create unique index promotions_code_key on promotions (lower(code));

-- ── Bookings ─────────────────────────────────────────────────────────────────
create table bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid references profiles(id) on delete set null,   -- null => guest checkout
  category booking_category not null,
  status booking_status not null default 'pending',
  payment_status payment_status not null default 'unpaid',
  guest_name text not null,
  guest_email text not null,
  guest_phone text,
  currency text not null default 'KES',
  subtotal_minor bigint not null check (subtotal_minor >= 0),
  discount_minor bigint not null default 0 check (discount_minor >= 0),
  service_charge_minor bigint not null default 0 check (service_charge_minor >= 0),
  tax_minor bigint not null default 0 check (tax_minor >= 0),
  total_minor bigint not null check (total_minor >= 0),
  deposit_minor bigint not null default 0 check (deposit_minor >= 0),
  amount_paid_minor bigint not null default 0 check (amount_paid_minor >= 0),
  amount_refunded_minor bigint not null default 0 check (amount_refunded_minor >= 0),
  promotion_id uuid references promotions(id) on delete set null,
  promo_code text,
  special_requests text,
  price_breakdown jsonb,
  start_date date,
  end_date date,
  hold_expires_at timestamptz,
  access_token_hash text,                                      -- sha256 of the one-time guest token; never exposed via PostgREST
  cancellation_requested_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index bookings_user_idx on bookings (user_id);
create index bookings_email_idx on bookings (lower(guest_email));
create index bookings_status_idx on bookings (status);
create index bookings_start_idx on bookings (start_date);
create index bookings_hold_idx on bookings (hold_expires_at) where status = 'awaiting_payment';

create table booking_items (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  kind text not null check (kind in ('accommodation_unit','experience_session','package_departure','service')),
  accommodation_id uuid references accommodations(id) on delete set null,
  unit_id uuid references accommodation_units(id) on delete set null,
  experience_id uuid references experiences(id) on delete set null,
  session_id uuid references experience_sessions(id) on delete set null,
  package_id uuid references packages(id) on delete set null,
  departure_id uuid references package_departures(id) on delete set null,
  extra_id uuid references extras(id) on delete set null,
  start_date date,
  end_date date,
  quantity int not null default 1,
  adults int not null default 0,
  children int not null default 0,
  unit_price_minor bigint not null default 0,
  total_minor bigint not null default 0,
  description text not null default ''
);
create index booking_items_booking_idx on booking_items (booking_id);

create table booking_guests (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  full_name text not null,
  age_group text not null default 'adult' check (age_group in ('adult','child','infant')),
  is_lead boolean not null default false,
  email text,
  phone text,
  notes text
);
create index booking_guests_booking_idx on booking_guests (booking_id);

create table booking_status_history (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  from_status booking_status,
  to_status booking_status not null,
  note text,
  changed_by uuid references profiles(id) on delete set null,   -- null => system
  created_at timestamptz not null default now()
);
create index booking_history_booking_idx on booking_status_history (booking_id, created_at);

create table inventory_holds (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  kind text not null check (kind in ('unit','session','departure')),
  unit_id uuid references accommodation_units(id) on delete cascade,
  session_id uuid references experience_sessions(id) on delete cascade,
  departure_id uuid references package_departures(id) on delete cascade,
  start_date date,
  end_date date,                                              -- exclusive
  quantity int not null default 1 check (quantity >= 1),
  status text not null default 'active' check (status in ('active','converted','expired','released')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  check ((kind = 'unit' and unit_id is not null and start_date is not null and end_date > start_date)
      or (kind = 'session' and session_id is not null)
      or (kind = 'departure' and departure_id is not null)),
  -- Database-level backstop against double booking: no two live holds on one unit may overlap.
  constraint inventory_holds_no_unit_overlap
    exclude using gist (unit_id with =, daterange(start_date, end_date, '[)') with &&)
    where (kind = 'unit' and status in ('active','converted'))
);
create index inventory_holds_booking_idx on inventory_holds (booking_id);
create index inventory_holds_session_idx on inventory_holds (session_id) where session_id is not null;
create index inventory_holds_departure_idx on inventory_holds (departure_id) where departure_id is not null;

-- ── Payments ─────────────────────────────────────────────────────────────────
create table payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete restrict,
  provider text not null,
  method text not null,
  kind text not null check (kind in ('deposit','balance','full','manual')),
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null default 'KES',
  status transaction_status not null default 'pending',
  provider_reference text,
  idempotency_key text not null unique,
  failure_reason text,
  paid_at timestamptz,
  expires_at timestamptz,
  recorded_by uuid references profiles(id) on delete set null,
  is_sandbox boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_booking_idx on payments (booking_id);
create index payments_provider_ref_idx on payments (provider, provider_reference);

create table payment_attempts (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id) on delete cascade,
  provider text not null,
  status transaction_status not null,
  request jsonb,
  response jsonb,
  error text,
  created_at timestamptz not null default now()
);
create table refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id) on delete restrict,
  booking_id uuid not null references bookings(id) on delete restrict,
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null default 'KES',
  reason text,
  status refund_status not null default 'requested',
  provider_reference text,
  requested_by uuid references profiles(id) on delete set null,
  approved_by uuid references profiles(id) on delete set null,
  processed_at timestamptz,
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index refunds_booking_idx on refunds (booking_id);
create table payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  signature_valid boolean not null default false,
  payload jsonb,
  processed boolean not null default false,
  processing_error text,
  received_at timestamptz not null default now(),
  unique (provider, event_id)
);

-- ── Customers ────────────────────────────────────────────────────────────────
create table favourites (
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null check (kind in ('accommodation','experience','package')),
  item_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, item_id)
);
create table reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete set null,
  booking_id uuid references bookings(id) on delete set null,
  kind text not null check (kind in ('accommodation','experience','package')),
  item_id uuid not null,
  rating int not null check (rating between 1 and 5),
  title text,
  body text not null check (char_length(body) between 1 and 4000),
  status text not null default 'pending' check (status in ('pending','published','rejected')),
  author_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index reviews_one_per_booking_item on reviews (booking_id, kind, item_id) where booking_id is not null;

-- ── Business operations ──────────────────────────────────────────────────────
create table events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  event_type text not null check (event_type in ('wedding','birthday','anniversary','corporate_retreat','conference','private_celebration')),
  summary text not null default '',
  description text not null default '',
  min_guests int not null default 1,
  max_guests int not null,
  facilities text[] not null default '{}',
  starting_price_minor bigint check (starting_price_minor is null or starting_price_minor >= 0),
  status content_status not null default 'draft',
  sort_order int not null default 0,
  image_path text,
  image_alt text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table event_enquiries (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references events(id) on delete set null,
  name text not null check (char_length(name) between 1 and 200),
  email text not null check (char_length(email) between 3 and 320 and email like '%_@_%'),
  phone text check (phone is null or char_length(phone) <= 40),
  event_type text not null check (event_type in ('wedding','birthday','anniversary','corporate_retreat','conference','private_celebration')),
  event_date date,
  guests int check (guests is null or guests between 1 and 5000),
  message text check (message is null or char_length(message) <= 4000),
  status text not null default 'new' check (status in ('new','contacted','quoted','won','lost')),
  assigned_to uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table dining_reservations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete set null,
  name text not null check (char_length(name) between 1 and 200),
  email text not null check (char_length(email) between 3 and 320 and email like '%_@_%'),
  phone text check (phone is null or char_length(phone) <= 40),
  reservation_date date not null,
  reservation_time text not null check (reservation_time ~ '^\d{2}:\d{2}$'),
  party_size int not null check (party_size between 1 and 100),
  occasion text check (occasion is null or char_length(occasion) <= 200),
  notes text check (notes is null or char_length(notes) <= 2000),
  status text not null default 'requested' check (status in ('requested','confirmed','cancelled','completed','no_show')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table enquiries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('general','private_dining','custom_getaway','corporate')),
  name text not null check (char_length(name) between 1 and 200),
  email text not null check (char_length(email) between 3 and 320 and email like '%_@_%'),
  phone text check (phone is null or char_length(phone) <= 40),
  subject text check (subject is null or char_length(subject) <= 300),
  message text not null check (char_length(message) between 1 and 4000),
  status text not null default 'new' check (status in ('new','in_progress','resolved','spam')),
  handled_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  audience text not null check (audience in ('user','staff')),
  type text not null,
  title text not null,
  body text not null default '',
  data jsonb not null default '{}'::jsonb,
  channel text not null default 'in_app' check (channel in ('in_app','email','sms','whatsapp')),
  -- 'delivered' may ONLY be written from a provider delivery confirmation. 'not_configured' when no provider exists.
  delivery_status text not null default 'queued' check (delivery_status in ('queued','sent','delivered','failed','not_configured')),
  provider_message_id text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on notifications (user_id, created_at desc);
create table promotion_redemptions (
  id uuid primary key default gen_random_uuid(),
  promotion_id uuid not null references promotions(id) on delete cascade,
  booking_id uuid not null references bookings(id) on delete cascade,
  user_id uuid references profiles(id) on delete set null,
  discount_minor bigint not null default 0,
  created_at timestamptz not null default now(),
  unique (promotion_id, booking_id)
);

-- ── Content ──────────────────────────────────────────────────────────────────
create table site_content (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  status text not null check (status in ('draft','published')),
  content jsonb not null default '{}'::jsonb,
  updated_by uuid references profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  unique (key, status)
);
create table galleries (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  sort_order int not null default 0
);
create table gallery_images (
  id uuid primary key default gen_random_uuid(),
  gallery_id uuid not null references galleries(id) on delete cascade,
  storage_path text not null,
  alt text not null default '',
  caption text,
  sort_order int not null default 0,
  is_cover boolean not null default false,
  is_featured boolean not null default false,
  status content_status not null default 'published',
  width int, height int,
  created_at timestamptz not null default now()
);
create table faqs (
  id uuid primary key default gen_random_uuid(),
  category text not null default 'General',
  question text not null,
  answer text not null,
  sort_order int not null default 0,
  status content_status not null default 'draft',
  updated_at timestamptz not null default now()
);
create table menus (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  image_path text,
  sort_order int not null default 0,
  status content_status not null default 'draft'
);
create table menu_items (
  id uuid primary key default gen_random_uuid(),
  menu_id uuid not null references menus(id) on delete cascade,
  section text not null default '',
  name text not null,
  description text,
  price_minor bigint check (price_minor is null or price_minor >= 0),
  dietary text[] not null default '{}',
  sort_order int not null default 0
);

-- ── Administration ───────────────────────────────────────────────────────────
create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references profiles(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  diff jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on audit_logs (created_at desc);
create table business_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ── updated_at triggers ──────────────────────────────────────────────────────
do $$
declare t text;
begin
  for t in select table_name from information_schema.columns
           where table_schema = 'public' and column_name = 'updated_at'
             and table_name in (select tablename from pg_tables where schemaname = 'public')
  loop
    execute format('create trigger %I before update on %I for each row execute function set_updated_at()', 'trg_' || t || '_updated', t);
  end loop;
end $$;
