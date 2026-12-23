import { ResourceManager } from '@/components/admin/ResourceManager'
import { StatusBadge } from '@/components/admin/AdminUi'
import { STATUS_OPTIONS, Tabs, d, m, useLookup, useOptions } from '@/components/admin/helpers'
import { useSeo } from '@/hooks/useSeo'
import { EVENT_TYPE_LABEL } from '@/lib/format'

const typeOpts = Object.entries(EVENT_TYPE_LABEL).map(([value, label]) => ({ value, label }))
function Venues() {
  return <ResourceManager table="events" title="Venues & packages" singular="Event offering" permission="enquiries.manage" slugFrom="name" searchCols={['name']} order={[{ col: 'sort_order', asc: true }]}
    defaults={{ status: 'draft', event_type: 'wedding', min_guests: 10, max_guests: 100, facilities: [], starting_price_minor: null, sort_order: 0, image_path: null, image_alt: null }}
    fields={[{ key: 'name', label: 'Name', required: true }, { key: 'event_type', label: 'Type', type: 'select', options: typeOpts }, { key: 'summary', label: 'Summary', type: 'textarea', required: true }, { key: 'description', label: 'Description', type: 'textarea' }, { key: 'min_guests', label: 'Min guests', type: 'number' }, { key: 'max_guests', label: 'Max guests', type: 'number' }, { key: 'starting_price_minor', label: 'Starting price', type: 'money', nullable: true }, { key: 'facilities', label: 'Facilities', type: 'list' }, { key: 'image_path', label: 'Image path / URL (or demo:scene)', nullable: true }, { key: 'image_alt', label: 'Image alt text', nullable: true }, { key: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS }, { key: 'sort_order', label: 'Sort order', type: 'number' }]}
    columns={[{ key: 'n', header: 'Name', cell: (r) => <span className="font-medium">{r.name}</span> }, { key: 't', header: 'Type', cell: (r) => EVENT_TYPE_LABEL[r.event_type] }, { key: 'g', header: 'Guests', cell: (r) => `${r.min_guests}–${r.max_guests}` }, { key: 'p', header: 'From', align: 'right', cell: (r) => (r.starting_price_minor ? m(r.starting_price_minor) : '—') }, { key: 's', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> }]} />
}
function Enquiries() {
  const evs = useOptions('events'), look = useLookup('events')
  return <ResourceManager table="event_enquiries" title="Quotation requests" intro="Move each lead through the pipeline." singular="Enquiry" permission="enquiries.manage" searchCols={['name', 'email']} canDelete={false}
    defaults={{}} fields={[{ key: 'name', label: 'Name' }, { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone', nullable: true }, { key: 'event_type', label: 'Type', type: 'select', options: typeOpts }, { key: 'event_id', label: 'Venue', type: 'select', options: evs, nullable: true }, { key: 'event_date', label: 'Date', type: 'date' }, { key: 'guests', label: 'Guests', type: 'number', nullable: true }, { key: 'message', label: 'Message', type: 'textarea', nullable: true }, { key: 'status', label: 'Status', type: 'select', options: ['new', 'contacted', 'quoted', 'won', 'lost'].map((v) => ({ value: v, label: v })) }]}
    columns={[{ key: 'n', header: 'From', cell: (r) => <><span className="font-medium">{r.name}</span><br /><span className="text-xs text-muted">{r.email}</span></> }, { key: 't', header: 'Event', cell: (r) => `${EVENT_TYPE_LABEL[r.event_type]} · ${r.guests ?? '?'} guests` }, { key: 'v', header: 'Venue', cell: (r) => (r.event_id ? look(r.event_id) : '—') }, { key: 'd', header: 'Date', cell: (r) => d(r.event_date) }, { key: 's', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> }]} />
}
export default function EventsAdmin() {
  useSeo({ title: 'Admin · Events', noindex: true })
  return <Tabs tabs={[{ id: 'e', label: 'Quotation requests', node: <Enquiries /> }, { id: 'v', label: 'Venues & packages', node: <Venues /> }]} />
}
