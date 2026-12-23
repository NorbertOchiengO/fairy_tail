# Database

48 tables in `public`, all with RLS enabled (asserted by `supabase/tests/db.test.ts`). Money = `bigint` minor units (KES ×100); dates = `date` with exclusive end; instants = `timestamptz`.

**Groups**: profiles/roles (`profiles`, `user_roles`, `role_permissions`) · catalogue (accommodations, units, rate plans, seasonal rates, experiences, sessions, packages, departures, images, categories, amenities, extras) · bookings (`bookings`, `booking_items`, `booking_guests`, `booking_status_history`, `inventory_holds`) · money (`payments`, `payment_attempts`, `payment_webhook_events`, `refunds`, `promotions`, `promotion_redemptions`) · content (`site_content` draft/published, faqs, menus, galleries, events, reviews) · operations (enquiries, event_enquiries, dining_reservations, notifications, audit_logs, business_settings).

**Integrity**
- `inventory_holds_no_unit_overlap` — GiST exclusion on (unit, daterange) for live holds.
- Capacity checks on sessions/departures; `create_booking_with_holds` locks rows `FOR UPDATE`.
- `bookings_guard_status` trigger enforces the transition table; `booking_status_history` is written by trigger.
- `prevent_booking_money_tamper` blocks direct edits of paid/refunded totals.
- `payments.idempotency_key` unique; `apply_payment_result` is idempotent.

**RLS model**: anonymous = published catalogue + insert-only enquiry forms; customers = own rows; staff = permission-based (`has_permission()`); money-moving RPCs are executable by `service_role` only. The guest-token hash column is not selectable by API roles.

**Tests**: `npm test` loads migrations + seed into PGlite and exercises the above.
