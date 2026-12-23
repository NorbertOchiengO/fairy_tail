-- Fairy Tail — 0007: role → permission matrix (mirror of supabase/functions/_shared/permissions.ts) + base settings.
insert into role_permissions (role, permission) values
  ('super_admin','bookings.read'),('super_admin','bookings.write'),('super_admin','bookings.cancel'),('super_admin','payments.read'),('super_admin','payments.refund'),
  ('super_admin','catalogue.write'),('super_admin','content.write'),('super_admin','customers.read'),('super_admin','enquiries.manage'),('super_admin','promotions.manage'),
  ('super_admin','reports.read'),('super_admin','staff.manage'),('super_admin','settings.manage'),
  ('resort_manager','bookings.read'),('resort_manager','bookings.write'),('resort_manager','bookings.cancel'),('resort_manager','payments.read'),('resort_manager','catalogue.write'),
  ('resort_manager','content.write'),('resort_manager','customers.read'),('resort_manager','enquiries.manage'),('resort_manager','promotions.manage'),('resort_manager','reports.read'),
  ('reservations_officer','bookings.read'),('reservations_officer','bookings.write'),('reservations_officer','bookings.cancel'),('reservations_officer','customers.read'),('reservations_officer','enquiries.manage'),
  ('finance_officer','bookings.read'),('finance_officer','payments.read'),('finance_officer','payments.refund'),('finance_officer','reports.read'),('finance_officer','customers.read'),
  ('content_manager','content.write'),('content_manager','catalogue.write'),('content_manager','promotions.manage')
on conflict do nothing;

insert into business_settings (key, value) values
  ('pricing', '{"currency":"KES","taxRatePercent":16,"taxInclusive":false,"serviceChargePercent":0,"depositPercent":30,"balanceDueDaysBeforeStart":14,"holdMinutes":30,"weekendNights":[5,6]}'::jsonb)
on conflict (key) do nothing;
