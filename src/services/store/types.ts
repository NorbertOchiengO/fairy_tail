import type { TableName, Tables } from '@/types/db'

export type FilterOp = 'eq' | 'neq' | 'in' | 'gt' | 'gte' | 'lt' | 'lte' | 'is' | 'ilike' | 'contains'
export interface Filter {
  col: string
  op: FilterOp
  value: unknown
}
export interface ListOptions {
  filters?: Filter[]
  order?: { col: string; asc?: boolean }[]
  limit?: number
  offset?: number
  /** Case-insensitive substring match across columns (OR). */
  search?: { cols: string[]; q: string }
}

export const eq = (col: string, value: unknown): Filter => ({ col, op: 'eq', value })
export const inList = (col: string, value: unknown[]): Filter => ({ col, op: 'in', value })
export const gte = (col: string, value: unknown): Filter => ({ col, op: 'gte', value })
export const lte = (col: string, value: unknown): Filter => ({ col, op: 'lte', value })
export const lt = (col: string, value: unknown): Filter => ({ col, op: 'lt', value })
export const gt = (col: string, value: unknown): Filter => ({ col, op: 'gt', value })

/** Primary-key columns for every table (composite keys included). */
export const PK: Record<TableName, string[]> = {
  profiles: ['id'], user_roles: ['user_id', 'role'], role_permissions: ['role', 'permission'], amenities: ['id'], cancellation_policies: ['id'], extras: ['id'],
  accommodation_categories: ['id'], accommodations: ['id'], accommodation_amenities: ['accommodation_id', 'amenity_id'], accommodation_units: ['id'], unit_blocks: ['id'],
  accommodation_images: ['id'], rate_plans: ['id'], seasonal_rates: ['id'], experience_categories: ['id'], experiences: ['id'], experience_sessions: ['id'], experience_images: ['id'],
  packages: ['id'], package_items: ['id'], package_departures: ['id'], package_images: ['id'], bookings: ['id'], booking_items: ['id'], booking_guests: ['id'],
  booking_status_history: ['id'], inventory_holds: ['id'], payments: ['id'], payment_attempts: ['id'], refunds: ['id'], payment_webhook_events: ['id'], favourites: ['user_id', 'kind', 'item_id'],
  reviews: ['id'], events: ['id'], event_enquiries: ['id'], dining_reservations: ['id'], enquiries: ['id'], notifications: ['id'], promotions: ['id'], promotion_redemptions: ['id'],
  site_content: ['id'], galleries: ['id'], gallery_images: ['id'], faqs: ['id'], menus: ['id'], menu_items: ['id'], audit_logs: ['id'], business_settings: ['key'],
}

/**
 * Generic table access used by both backends. In Supabase mode every call is subject to RLS, so the
 * browser can only do what policies allow. Sensitive multi-step operations are NOT done through this
 * interface — they go through `api` (Edge Functions / RPC).
 */
export interface DataStore {
  list<K extends TableName>(table: K, opts?: ListOptions): Promise<Tables[K][]>
  get<K extends TableName>(table: K, id: string): Promise<Tables[K] | null>
  first<K extends TableName>(table: K, filters: Filter[]): Promise<Tables[K] | null>
  count(table: TableName, filters?: Filter[]): Promise<number>
  insert<K extends TableName>(table: K, row: Partial<Tables[K]>): Promise<Tables[K]>
  insertMany<K extends TableName>(table: K, rows: Partial<Tables[K]>[]): Promise<Tables[K][]>
  update<K extends TableName>(table: K, id: string, patch: Partial<Tables[K]>): Promise<Tables[K]>
  updateWhere<K extends TableName>(table: K, filters: Filter[], patch: Partial<Tables[K]>): Promise<number>
  upsert<K extends TableName>(table: K, row: Partial<Tables[K]>): Promise<Tables[K]>
  remove(table: TableName, id: string): Promise<void>
  removeWhere(table: TableName, filters: Filter[]): Promise<number>
  /** Subscribe to changes (Supabase Realtime; demo store emits locally). Returns unsubscribe. */
  subscribe(table: TableName, cb: () => void): () => void
}
