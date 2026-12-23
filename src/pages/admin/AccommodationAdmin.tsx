import { ResourceManager } from '@/components/admin/ResourceManager'
import { ImageManager } from '@/components/admin/ImageManager'
import { StatusBadge } from '@/components/admin/AdminUi'
import { STATUS_OPTIONS, Tabs, d, m, useLookup, useOptions } from '@/components/admin/helpers'
import { useAuth } from '@/app/AuthProvider'
import { useSeo } from '@/hooks/useSeo'

function Properties() {
  const { can } = useAuth()
  const cats = useOptions('accommodation_categories'), pols = useOptions('cancellation_policies'), amen = useOptions('amenities')
  return <ResourceManager table="accommodations" title="Properties" singular="Property" permission="catalogue.write" slugFrom="name" searchCols={['name', 'summary']}
    defaults={{ status: 'draft', max_guests: 2, bedrooms: 1, check_in_time: '14:00', check_out_time: '10:00', min_nights: 1, facilities: [], house_rules: [], is_featured: false, sort_order: 0, bed_configuration: null, size_sqm: null, max_nights: null, cancellation_policy_id: null, category_id: null, seo_title: null, seo_description: null }}
    fields={[
      { key: 'name', label: 'Name', required: true }, { key: 'category_id', label: 'Category', type: 'select', options: cats, nullable: true },
      { key: 'summary', label: 'Summary', type: 'textarea', required: true }, { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'max_guests', label: 'Max guests per unit', type: 'number', min: 1 }, { key: 'bedrooms', label: 'Bedrooms', type: 'number', min: 0 },
      { key: 'bed_configuration', label: 'Beds', nullable: true }, { key: 'size_sqm', label: 'Size (m²)', type: 'number', nullable: true },
      { key: 'check_in_time', label: 'Check-in', type: 'time' }, { key: 'check_out_time', label: 'Check-out', type: 'time' },
      { key: 'min_nights', label: 'Min nights', type: 'number', min: 1 }, { key: 'max_nights', label: 'Max nights', type: 'number', nullable: true },
      { key: 'facilities', label: 'Facilities', type: 'list' }, { key: 'house_rules', label: 'House rules', type: 'list' },
      { key: 'cancellation_policy_id', label: 'Cancellation policy', type: 'select', options: pols, nullable: true },
      { key: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS }, { key: 'is_featured', label: 'Featured on homepage', type: 'boolean' },
      { key: 'sort_order', label: 'Sort order', type: 'number' }, { key: 'seo_title', label: 'SEO title', nullable: true }, { key: 'seo_description', label: 'SEO description', type: 'textarea', nullable: true },
    ]}
    columns={[{ key: 'n', header: 'Name', cell: (r) => <span className="font-medium">{r.name}</span> }, { key: 'g', header: 'Guests', cell: (r) => r.max_guests }, { key: 's', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> }, { key: 'f', header: 'Featured', cell: (r) => (r.is_featured ? 'Yes' : '') }]}
    renderExtra={(r) => <div className="grid gap-6"><p className="text-xs text-muted">Amenities ({amen.length} available) are managed in Settings. Publishing makes this visible on the website.</p><ImageManager table="accommodation_images" fk="accommodation_id" ownerId={r.id} canWrite={can('catalogue.write')} /></div>} />
}
function Units() {
  const acc = useOptions('accommodations'), look = useLookup('accommodations')
  return <ResourceManager table="accommodation_units" title="Units" intro="Each unit is one physical room/lodge. Availability is counted per unit." singular="Unit" permission="catalogue.write" searchCols={['code', 'name']}
    defaults={{ status: 'active', notes: null }} fields={[{ key: 'accommodation_id', label: 'Property', type: 'select', options: acc, required: true }, { key: 'code', label: 'Code', required: true }, { key: 'name', label: 'Name', required: true }, { key: 'status', label: 'Status', type: 'select', options: [{ value: 'active', label: 'Active' }, { value: 'maintenance', label: 'Maintenance' }, { value: 'retired', label: 'Retired' }] }, { key: 'notes', label: 'Notes', type: 'textarea', nullable: true }]}
    columns={[{ key: 'c', header: 'Code', cell: (r) => r.code }, { key: 'n', header: 'Name', cell: (r) => r.name }, { key: 'a', header: 'Property', cell: (r) => look(r.accommodation_id) }, { key: 's', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> }]} />
}
function Blocks() {
  const units = useOptions('accommodation_units', 'code'), look = useLookup('accommodation_units', 'code')
  return <ResourceManager table="unit_blocks" title="Blocked dates" intro="Block a unit for maintenance or owner use. Blocked nights are never sold." singular="Block" permission="catalogue.write" searchCols={['reason']}
    defaults={{ reason: null }} fields={[{ key: 'unit_id', label: 'Unit', type: 'select', options: units, required: true }, { key: 'start_date', label: 'From', type: 'date', required: true }, { key: 'end_date', label: 'Until (exclusive)', type: 'date', required: true }, { key: 'reason', label: 'Reason', nullable: true }]}
    columns={[{ key: 'u', header: 'Unit', cell: (r) => look(r.unit_id) }, { key: 'f', header: 'From', cell: (r) => d(r.start_date) }, { key: 't', header: 'Until', cell: (r) => d(r.end_date) }, { key: 'r', header: 'Reason', cell: (r) => r.reason }]} />
}
function Rates() {
  const acc = useOptions('accommodations'), look = useLookup('accommodations')
  return <ResourceManager table="rate_plans" title="Rate plans" intro="Prices are in KES (major units). Weekend rate applies to Friday and Saturday nights." singular="Rate plan" permission="catalogue.write" searchCols={['name']}
    defaults={{ active: true, is_default: true, included_guests: 2, extra_adult_minor: 0, extra_child_minor: 0, weekend_rate_minor: null }}
    fields={[{ key: 'accommodation_id', label: 'Property', type: 'select', options: acc, required: true }, { key: 'name', label: 'Name', required: true }, { key: 'base_rate_minor', label: 'Nightly rate', type: 'money', required: true }, { key: 'weekend_rate_minor', label: 'Weekend rate', type: 'money', nullable: true }, { key: 'included_guests', label: 'Guests included', type: 'number', min: 1 }, { key: 'extra_adult_minor', label: 'Extra adult / night', type: 'money' }, { key: 'extra_child_minor', label: 'Extra child / night', type: 'money' }, { key: 'is_default', label: 'Default plan', type: 'boolean' }, { key: 'active', label: 'Active', type: 'boolean' }]}
    columns={[{ key: 'a', header: 'Property', cell: (r) => look(r.accommodation_id) }, { key: 'n', header: 'Plan', cell: (r) => r.name }, { key: 'b', header: 'Nightly', align: 'right', cell: (r) => m(r.base_rate_minor) }, { key: 'w', header: 'Weekend', align: 'right', cell: (r) => (r.weekend_rate_minor ? m(r.weekend_rate_minor) : '—') }, { key: 'x', header: 'Active', cell: (r) => (r.active ? 'Yes' : 'No') }]} />
}
function Seasonal() {
  const plans = useOptions('rate_plans'), look = useLookup('rate_plans')
  return <ResourceManager table="seasonal_rates" title="Seasonal rates" intro="Higher-priority rules win when seasons overlap." singular="Season" permission="catalogue.write" searchCols={['name']}
    defaults={{ priority: 1, weekend_rate_minor: null, min_stay: null }}
    fields={[{ key: 'rate_plan_id', label: 'Rate plan', type: 'select', options: plans, required: true }, { key: 'name', label: 'Season name', required: true }, { key: 'start_date', label: 'Start', type: 'date', required: true }, { key: 'end_date', label: 'End (inclusive)', type: 'date', required: true }, { key: 'rate_minor', label: 'Nightly rate', type: 'money', required: true }, { key: 'weekend_rate_minor', label: 'Weekend rate', type: 'money', nullable: true }, { key: 'min_stay', label: 'Min stay (nights)', type: 'number', nullable: true }, { key: 'priority', label: 'Priority', type: 'number' }]}
    columns={[{ key: 'n', header: 'Season', cell: (r) => r.name }, { key: 'p', header: 'Plan', cell: (r) => look(r.rate_plan_id) }, { key: 'd', header: 'Dates', cell: (r) => `${d(r.start_date)} → ${d(r.end_date)}` }, { key: 'r', header: 'Rate', align: 'right', cell: (r) => m(r.rate_minor) }]} />
}
export default function AccommodationAdmin() {
  useSeo({ title: 'Admin · Accommodation', noindex: true })
  return <Tabs tabs={[{ id: 'p', label: 'Properties', node: <Properties /> }, { id: 'u', label: 'Units', node: <Units /> }, { id: 'r', label: 'Rate plans', node: <Rates /> }, { id: 's', label: 'Seasonal rates', node: <Seasonal /> }, { id: 'b', label: 'Blocked dates', node: <Blocks /> }]} />
}
