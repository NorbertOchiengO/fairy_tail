import { ResourceManager } from '@/components/admin/ResourceManager'
import { ImageManager } from '@/components/admin/ImageManager'
import { StatusBadge } from '@/components/admin/AdminUi'
import { STATUS_OPTIONS, Tabs, d, m, useLookup, useOptions } from '@/components/admin/helpers'
import { useAuth } from '@/app/AuthProvider'
import { useSeo } from '@/hooks/useSeo'
import { PACKAGE_TYPE_LABEL } from '@/lib/format'

function List() {
  const { can } = useAuth(), pols = useOptions('cancellation_policies')
  return <ResourceManager table="packages" title="Packages" singular="Package" permission="catalogue.write" slugFrom="name" searchCols={['name', 'summary']}
    defaults={{ status: 'draft', package_type: 'weekend_getaway', duration_nights: 2, price_per_person_minor: 0, child_price_minor: null, single_supplement_minor: 0, min_travellers: 1, max_travellers: 10, inclusions: [], exclusions: [], booking_requirements: [], is_featured: false, sort_order: 0, cancellation_policy_id: null, seo_title: null, seo_description: null }}
    fields={[{ key: 'name', label: 'Name', required: true }, { key: 'package_type', label: 'Type', type: 'select', options: Object.entries(PACKAGE_TYPE_LABEL).map(([value, label]) => ({ value, label })) }, { key: 'summary', label: 'Summary', type: 'textarea', required: true }, { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'duration_nights', label: 'Nights', type: 'number', min: 0 }, { key: 'price_per_person_minor', label: 'Price per person', type: 'money' }, { key: 'child_price_minor', label: 'Child price', type: 'money', nullable: true }, { key: 'single_supplement_minor', label: 'Single supplement', type: 'money' },
      { key: 'min_travellers', label: 'Min travellers', type: 'number', min: 1 }, { key: 'max_travellers', label: 'Max travellers', type: 'number', min: 1 }, { key: 'inclusions', label: 'Inclusions', type: 'list' }, { key: 'exclusions', label: 'Exclusions', type: 'list' }, { key: 'booking_requirements', label: 'Requirements', type: 'list' },
      { key: 'cancellation_policy_id', label: 'Cancellation policy', type: 'select', options: pols, nullable: true }, { key: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS }, { key: 'is_featured', label: 'Featured', type: 'boolean' }, { key: 'sort_order', label: 'Sort order', type: 'number' }]}
    columns={[{ key: 'n', header: 'Name', cell: (r) => <span className="font-medium">{r.name}</span> }, { key: 'd', header: 'Nights', cell: (r) => r.duration_nights }, { key: 'p', header: 'Per person', align: 'right', cell: (r) => m(r.price_per_person_minor) }, { key: 's', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> }]}
    renderExtra={(r) => <ImageManager table="package_images" fk="package_id" ownerId={r.id} canWrite={can('catalogue.write')} />} />
}
function Departures() {
  const ps = useOptions('packages'), look = useLookup('packages')
  return <ResourceManager table="package_departures" title="Departures" singular="Departure" permission="catalogue.write" searchCols={[]} order={[{ col: 'departs_on', asc: false }]}
    defaults={{ seats_total: 10, seats_reserved: 0, price_override_minor: null, booking_closes_on: null, status: 'open' }}
    fields={[{ key: 'package_id', label: 'Package', type: 'select', options: ps, required: true }, { key: 'departs_on', label: 'Departs', type: 'date', required: true }, { key: 'returns_on', label: 'Returns', type: 'date', required: true }, { key: 'seats_total', label: 'Seats', type: 'number', min: 1 }, { key: 'price_override_minor', label: 'Price override', type: 'money', nullable: true }, { key: 'booking_closes_on', label: 'Booking closes', type: 'date' }, { key: 'status', label: 'Status', type: 'select', options: [{ value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }, { value: 'cancelled', label: 'Cancelled' }] }]}
    columns={[{ key: 'p', header: 'Package', cell: (r) => look(r.package_id) }, { key: 'd', header: 'Departs', cell: (r) => d(r.departs_on) }, { key: 'c', header: 'Seats', cell: (r) => `${r.seats_reserved} / ${r.seats_total}` }, { key: 's', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> }]} />
}
function Itinerary() {
  const ps = useOptions('packages'), look = useLookup('packages')
  return <ResourceManager table="package_items" title="Itinerary" singular="Itinerary item" permission="catalogue.write" searchCols={['title']} order={[{ col: 'day_number', asc: true }]} canDelete
    defaults={{ day_number: 1, sort_order: 0, kind: 'other' }}
    fields={[{ key: 'package_id', label: 'Package', type: 'select', options: ps, required: true }, { key: 'day_number', label: 'Day', type: 'number', min: 1 }, { key: 'title', label: 'Title', required: true }, { key: 'description', label: 'Description', type: 'textarea' }, { key: 'kind', label: 'Kind', type: 'select', options: ['accommodation', 'experience', 'dining', 'transfer', 'other'].map((v) => ({ value: v, label: v })) }, { key: 'sort_order', label: 'Order within day', type: 'number' }]}
    columns={[{ key: 'p', header: 'Package', cell: (r) => look(r.package_id) }, { key: 'd', header: 'Day', cell: (r) => r.day_number }, { key: 't', header: 'Title', cell: (r) => r.title }]} />
}
export default function PackagesAdmin() {
  useSeo({ title: 'Admin · Packages', noindex: true })
  return <Tabs tabs={[{ id: 'p', label: 'Packages', node: <List /> }, { id: 'd', label: 'Departures', node: <Departures /> }, { id: 'i', label: 'Itinerary', node: <Itinerary /> }]} />
}
