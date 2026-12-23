import type { AppRole, Permission } from './types.ts'

export const ALL_PERMISSIONS: Permission[] = [
  'bookings.read',
  'bookings.write',
  'bookings.cancel',
  'payments.read',
  'payments.refund',
  'catalogue.write',
  'content.write',
  'customers.read',
  'enquiries.manage',
  'promotions.manage',
  'reports.read',
  'staff.manage',
  'settings.manage',
]

/**
 * Role → permission matrix. This is the SINGLE source of truth: the seed migration inserts exactly
 * these rows into `role_permissions`, and the UI only uses it to hide controls (never as security).
 */
export const ROLE_PERMISSIONS: Record<AppRole, Permission[]> = {
  super_admin: [...ALL_PERMISSIONS],
  resort_manager: [
    'bookings.read', 'bookings.write', 'bookings.cancel', 'payments.read', 'catalogue.write',
    'content.write', 'customers.read', 'enquiries.manage', 'promotions.manage', 'reports.read',
  ],
  reservations_officer: ['bookings.read', 'bookings.write', 'bookings.cancel', 'customers.read', 'enquiries.manage'],
  finance_officer: ['bookings.read', 'payments.read', 'payments.refund', 'reports.read', 'customers.read'],
  content_manager: ['content.write', 'catalogue.write', 'promotions.manage'],
}

export const ROLE_LABEL: Record<AppRole, string> = {
  super_admin: 'Super Administrator',
  resort_manager: 'Resort Manager',
  reservations_officer: 'Reservations Officer',
  finance_officer: 'Finance Officer',
  content_manager: 'Content Manager',
}

export function permissionsFor(roles: AppRole[]): Set<Permission> {
  const set = new Set<Permission>()
  for (const r of roles) for (const p of ROLE_PERMISSIONS[r] ?? []) set.add(p)
  return set
}

export function can(roles: AppRole[], perm: Permission): boolean {
  return permissionsFor(roles).has(perm)
}
