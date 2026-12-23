// ─────────────────────────────────────────────────────────────────────────────
// DATABASE CONTRACT — row shapes for every table. The SQL migrations in supabase/migrations MUST
// match these (column names, nullability, enums). The in-browser demo store uses the same shapes.
// Money = integer minor units. Dates = 'YYYY-MM-DD'. Timestamps = ISO-8601 strings. ids = uuid strings.
// ─────────────────────────────────────────────────────────────────────────────
import type {
  AppRole,
  BookingCategory,
  BookingStatus,
  CancellationRule,
  DiscountType,
  PaymentStatus,
  RefundStatus,
  TransactionStatus,
} from '@shared/types.ts'

export type {
  AppRole,
  BookingCategory,
  BookingStatus,
  PaymentStatus,
  RefundStatus,
  TransactionStatus,
  DiscountType,
  CancellationRule,
}

export type ContentStatus = 'draft' | 'published' | 'archived'
export type Id = string
type Ts = string

interface Base {
  id: Id
  created_at: Ts
  updated_at: Ts
}

// ── Identity & permissions ───────────────────────────────────────────────────
export interface Profile {
  id: Id // = auth.users.id
  email: string
  full_name: string | null
  phone: string | null
  country: string | null
  avatar_path: string | null
  marketing_opt_in: boolean
  created_at: Ts
  updated_at: Ts
}
export interface UserRole {
  user_id: Id
  role: AppRole
  granted_by: Id | null
  created_at: Ts
}
export interface RolePermission {
  role: AppRole
  permission: string
}

// ── Catalogue: shared ────────────────────────────────────────────────────────
export interface Amenity {
  id: Id
  slug: string
  name: string
  icon: string | null // lucide icon name
  group_name: string | null
  sort_order: number
}
export interface CancellationPolicy extends Base {
  name: string
  description: string | null
  rules: CancellationRule[] // jsonb
}
export interface Extra extends Base {
  name: string
  description: string | null
  price_minor: number
  pricing_mode: 'per_booking' | 'per_person' | 'per_night'
  applies_to: BookingCategory[]
  active: boolean
}

// ── Accommodation ────────────────────────────────────────────────────────────
export interface AccommodationCategory {
  id: Id
  slug: string
  name: string
  description: string | null
  sort_order: number
}
export interface Accommodation extends Base {
  slug: string
  category_id: Id | null
  name: string
  summary: string
  description: string
  max_guests: number // per room/unit
  bedrooms: number
  bed_configuration: string | null
  size_sqm: number | null
  facilities: string[]
  house_rules: string[]
  check_in_time: string // 'HH:MM'
  check_out_time: string
  min_nights: number
  max_nights: number | null
  cancellation_policy_id: Id | null
  status: ContentStatus
  is_featured: boolean
  sort_order: number
  seo_title: string | null
  seo_description: string | null
}
export interface AccommodationAmenity {
  accommodation_id: Id
  amenity_id: Id
}
export interface AccommodationUnit extends Base {
  accommodation_id: Id
  code: string // e.g. "HL-01"
  name: string
  status: 'active' | 'maintenance' | 'retired'
  notes: string | null
}
export interface UnitBlock {
  id: Id
  unit_id: Id
  start_date: string
  end_date: string // exclusive
  reason: string | null
  created_by: Id | null
  created_at: Ts
}
export interface MediaImage {
  id: Id
  storage_path: string // 'demo:<scene>' | absolute URL | path in a Supabase Storage bucket
  alt: string
  sort_order: number
  is_cover: boolean
  width: number | null
  height: number | null
  created_at: Ts
}
export interface AccommodationImage extends MediaImage {
  accommodation_id: Id
}
export interface RatePlan extends Base {
  accommodation_id: Id
  name: string
  base_rate_minor: number
  weekend_rate_minor: number | null
  extra_adult_minor: number
  extra_child_minor: number
  included_guests: number
  is_default: boolean
  active: boolean
}
export interface SeasonalRate extends Base {
  rate_plan_id: Id
  name: string
  start_date: string
  end_date: string
  rate_minor: number
  weekend_rate_minor: number | null
  min_stay: number | null
  priority: number
}

// ── Experiences ──────────────────────────────────────────────────────────────
export interface ExperienceCategory {
  id: Id
  slug: string
  name: string
  description: string | null
  sort_order: number
}
export interface Experience extends Base {
  slug: string
  category_id: Id | null
  name: string
  summary: string
  description: string
  duration_minutes: number
  location: string
  price_minor: number // per adult
  child_price_minor: number | null
  min_participants: number
  max_participants: number
  min_age: number | null
  includes: string[]
  requirements: string[]
  cancellation_policy_id: Id | null
  status: ContentStatus
  is_featured: boolean
  sort_order: number
  seo_title: string | null
  seo_description: string | null
}
export interface ExperienceSession extends Base {
  experience_id: Id
  starts_at: Ts
  ends_at: Ts
  capacity: number
  reserved_count: number // maintained transactionally by the booking RPCs; CHECK (reserved_count <= capacity)
  price_override_minor: number | null
  status: 'open' | 'closed' | 'cancelled'
}
export interface ExperienceImage extends MediaImage {
  experience_id: Id
}

// ── Packages ─────────────────────────────────────────────────────────────────
export type PackageType =
  | 'weekend_getaway'
  | 'romantic_escape'
  | 'family_vacation'
  | 'honeymoon'
  | 'adventure'
  | 'group_retreat'
  | 'corporate'
  | 'custom'
export interface Package extends Base {
  slug: string
  name: string
  package_type: PackageType
  summary: string
  description: string
  duration_nights: number
  price_per_person_minor: number
  child_price_minor: number | null
  single_supplement_minor: number
  min_travellers: number
  max_travellers: number
  inclusions: string[]
  exclusions: string[]
  booking_requirements: string[]
  cancellation_policy_id: Id | null
  status: ContentStatus
  is_featured: boolean
  sort_order: number
  seo_title: string | null
  seo_description: string | null
}
export interface PackageItem {
  id: Id
  package_id: Id
  day_number: number
  title: string
  description: string
  kind: 'accommodation' | 'experience' | 'dining' | 'transfer' | 'other'
  sort_order: number
}
export interface PackageDeparture extends Base {
  package_id: Id
  departs_on: string
  returns_on: string
  seats_total: number
  seats_reserved: number // CHECK (seats_reserved <= seats_total)
  price_override_minor: number | null
  booking_closes_on: string | null
  status: 'open' | 'closed' | 'cancelled'
}
export interface PackageImage extends MediaImage {
  package_id: Id
}

// ── Bookings ─────────────────────────────────────────────────────────────────
export interface Booking extends Base {
  reference: string // FT-XXXXXXXX, unique
  user_id: Id | null // null => guest checkout
  category: BookingCategory
  status: BookingStatus
  payment_status: PaymentStatus
  guest_name: string
  guest_email: string
  guest_phone: string | null
  currency: string
  subtotal_minor: number
  discount_minor: number
  service_charge_minor: number
  tax_minor: number
  total_minor: number
  deposit_minor: number
  amount_paid_minor: number
  amount_refunded_minor: number
  promotion_id: Id | null
  promo_code: string | null
  special_requests: string | null
  price_breakdown: unknown // jsonb snapshot of the Quote (lines, tax mode, etc.)
  start_date: string | null // denormalised for fast filtering / arrivals
  end_date: string | null
  hold_expires_at: Ts | null
  access_token_hash: string | null // guest lookup secret (hashed); never exposed to the client
  cancellation_requested_at: Ts | null
  cancelled_at: Ts | null
  cancellation_reason: string | null
  confirmed_at: Ts | null
}
export interface BookingItem {
  id: Id
  booking_id: Id
  kind: 'accommodation_unit' | 'experience_session' | 'package_departure' | 'service'
  accommodation_id: Id | null
  unit_id: Id | null
  experience_id: Id | null
  session_id: Id | null
  package_id: Id | null
  departure_id: Id | null
  extra_id: Id | null
  start_date: string | null
  end_date: string | null
  quantity: number
  adults: number
  children: number
  unit_price_minor: number
  total_minor: number
  description: string
}
export interface BookingGuest {
  id: Id
  booking_id: Id
  full_name: string
  age_group: 'adult' | 'child' | 'infant'
  is_lead: boolean
  email: string | null
  phone: string | null
  notes: string | null
}
export interface BookingStatusHistory {
  id: Id
  booking_id: Id
  from_status: BookingStatus | null
  to_status: BookingStatus
  note: string | null
  changed_by: Id | null // null => system
  created_at: Ts
}
export interface InventoryHold {
  id: Id
  booking_id: Id
  kind: 'unit' | 'session' | 'departure'
  unit_id: Id | null
  session_id: Id | null
  departure_id: Id | null
  start_date: string | null
  end_date: string | null // exclusive
  quantity: number
  status: 'active' | 'converted' | 'expired' | 'released'
  expires_at: Ts | null
  created_at: Ts
}

// ── Payments ─────────────────────────────────────────────────────────────────
export interface Payment extends Base {
  booking_id: Id
  provider: string // 'sandbox' | 'mpesa' | 'card' | 'manual'
  method: string
  kind: 'deposit' | 'balance' | 'full' | 'manual'
  amount_minor: number
  currency: string
  status: TransactionStatus
  provider_reference: string | null
  idempotency_key: string // unique
  failure_reason: string | null
  paid_at: Ts | null
  expires_at: Ts | null
  recorded_by: Id | null // staff who recorded a manual payment
  is_sandbox: boolean
}
export interface PaymentAttempt {
  id: Id
  payment_id: Id
  provider: string
  status: TransactionStatus
  request: unknown
  response: unknown
  error: string | null
  created_at: Ts
}
export interface Refund extends Base {
  payment_id: Id
  booking_id: Id
  amount_minor: number
  currency: string
  reason: string | null
  status: RefundStatus
  provider_reference: string | null
  requested_by: Id | null
  approved_by: Id | null
  processed_at: Ts | null
  failure_reason: string | null
}
export interface PaymentWebhookEvent {
  id: Id
  provider: string
  event_id: string // unique per provider
  signature_valid: boolean
  payload: unknown
  processed: boolean
  processing_error: string | null
  received_at: Ts
}

// ── Customers ────────────────────────────────────────────────────────────────
export interface Favourite {
  user_id: Id
  kind: 'accommodation' | 'experience' | 'package'
  item_id: Id
  created_at: Ts
}
export interface Review extends Base {
  user_id: Id | null // null for imported / demonstration reviews
  booking_id: Id | null
  kind: 'accommodation' | 'experience' | 'package'
  item_id: Id
  rating: number // 1..5
  title: string | null
  body: string
  status: 'pending' | 'published' | 'rejected'
  author_name: string
}

// ── Business operations ──────────────────────────────────────────────────────
export type EventType = 'wedding' | 'birthday' | 'anniversary' | 'corporate_retreat' | 'conference' | 'private_celebration'
export interface ResortEvent extends Base {
  slug: string
  name: string
  event_type: EventType
  summary: string
  description: string
  min_guests: number
  max_guests: number
  facilities: string[]
  starting_price_minor: number | null
  status: ContentStatus
  sort_order: number
  image_path: string | null
  image_alt: string | null
}
export interface EventEnquiry extends Base {
  event_id: Id | null
  name: string
  email: string
  phone: string | null
  event_type: EventType
  event_date: string | null
  guests: number | null
  message: string | null
  status: 'new' | 'contacted' | 'quoted' | 'won' | 'lost'
  assigned_to: Id | null
}
export interface DiningReservation extends Base {
  user_id: Id | null
  name: string
  email: string
  phone: string | null
  reservation_date: string
  reservation_time: string // 'HH:MM'
  party_size: number
  occasion: string | null
  notes: string | null
  status: 'requested' | 'confirmed' | 'cancelled' | 'completed' | 'no_show'
}
export interface Enquiry extends Base {
  kind: 'general' | 'private_dining' | 'custom_getaway' | 'corporate'
  name: string
  email: string
  phone: string | null
  subject: string | null
  message: string
  status: 'new' | 'in_progress' | 'resolved' | 'spam'
  handled_by: Id | null
}
export interface Notification {
  id: Id
  user_id: Id | null // null + audience 'staff' => all staff with the relevant permission
  audience: 'user' | 'staff'
  type: string // e.g. 'booking.created', 'payment.succeeded', 'payment.failed', 'booking.confirmed', 'booking.cancelled', 'refund.processed', 'arrival.upcoming', 'activity.upcoming', 'enquiry.new'
  title: string
  body: string
  data: Record<string, unknown>
  channel: 'in_app' | 'email' | 'sms' | 'whatsapp'
  /** 'delivered' may ONLY be set from a provider confirmation. 'not_configured' when no provider exists. */
  delivery_status: 'queued' | 'sent' | 'delivered' | 'failed' | 'not_configured'
  provider_message_id: string | null
  read_at: Ts | null
  created_at: Ts
}
export interface Promotion extends Base {
  code: string
  name: string
  description: string | null
  discount_type: DiscountType
  discount_value: number
  min_spend_minor: number
  applies_to: BookingCategory[]
  valid_from: string | null
  valid_to: string | null
  max_redemptions: number | null
  redemption_count: number
  per_user_limit: number | null
  active: boolean
  show_banner: boolean
  banner_text: string | null
}
export interface PromotionRedemption {
  id: Id
  promotion_id: Id
  booking_id: Id
  user_id: Id | null
  discount_minor: number
  created_at: Ts
}

// ── Content ──────────────────────────────────────────────────────────────────
/** One draft row and/or one published row per key (unique(key,status)). Public RLS: status='published'. */
export interface SiteContent {
  id: Id
  key: string // 'home.hero' | 'home.story' | 'home.promo' | 'about' | 'contact' | 'footer' | 'policies' | 'banner' | 'location' …
  status: 'draft' | 'published'
  content: Record<string, unknown>
  updated_by: Id | null
  updated_at: Ts
  published_at: Ts | null
}
export interface Gallery {
  id: Id
  slug: string
  name: string
  description: string | null
  sort_order: number
}
export interface GalleryImage extends MediaImage {
  gallery_id: Id
  caption: string | null
  status: ContentStatus
  is_featured: boolean
}
export interface Faq {
  id: Id
  category: string
  question: string
  answer: string
  sort_order: number
  status: ContentStatus
  updated_at: Ts
}
export interface Menu {
  id: Id
  name: string // e.g. "Breakfast", "Supper", "Drinks"
  description: string | null
  image_path: string | null
  sort_order: number
  status: ContentStatus
}
export interface MenuItem {
  id: Id
  menu_id: Id
  section: string
  name: string
  description: string | null
  price_minor: number | null
  dietary: string[] // 'vegetarian' | 'vegan' | 'gluten-free' | …
  sort_order: number
}

// ── Administration ───────────────────────────────────────────────────────────
export interface AuditLog {
  id: Id
  actor_id: Id | null
  action: string // 'booking.cancel', 'refund.approve', 'content.publish', …
  entity: string
  entity_id: string | null
  diff: unknown
  created_at: Ts
}
export interface BusinessSetting {
  key: string // 'pricing' | 'business' | 'booking' | 'payments' | 'notifications' | 'seo'
  value: Record<string, unknown>
  updated_by: Id | null
  updated_at: Ts
}

/** Table-name → row type map. Used by the generic data store for end-to-end typing. */
export interface Tables {
  profiles: Profile
  user_roles: UserRole
  role_permissions: RolePermission
  amenities: Amenity
  cancellation_policies: CancellationPolicy
  extras: Extra
  accommodation_categories: AccommodationCategory
  accommodations: Accommodation
  accommodation_amenities: AccommodationAmenity
  accommodation_units: AccommodationUnit
  unit_blocks: UnitBlock
  accommodation_images: AccommodationImage
  rate_plans: RatePlan
  seasonal_rates: SeasonalRate
  experience_categories: ExperienceCategory
  experiences: Experience
  experience_sessions: ExperienceSession
  experience_images: ExperienceImage
  packages: Package
  package_items: PackageItem
  package_departures: PackageDeparture
  package_images: PackageImage
  bookings: Booking
  booking_items: BookingItem
  booking_guests: BookingGuest
  booking_status_history: BookingStatusHistory
  inventory_holds: InventoryHold
  payments: Payment
  payment_attempts: PaymentAttempt
  refunds: Refund
  payment_webhook_events: PaymentWebhookEvent
  favourites: Favourite
  reviews: Review
  events: ResortEvent
  event_enquiries: EventEnquiry
  dining_reservations: DiningReservation
  enquiries: Enquiry
  notifications: Notification
  promotions: Promotion
  promotion_redemptions: PromotionRedemption
  site_content: SiteContent
  galleries: Gallery
  gallery_images: GalleryImage
  faqs: Faq
  menus: Menu
  menu_items: MenuItem
  audit_logs: AuditLog
  business_settings: BusinessSetting
}
export type TableName = keyof Tables
