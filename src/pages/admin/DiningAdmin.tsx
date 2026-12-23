import { ResourceManager } from '@/components/admin/ResourceManager'
import { StatusBadge } from '@/components/admin/AdminUi'
import { STATUS_OPTIONS, Tabs, d, m, useLookup, useOptions } from '@/components/admin/helpers'
import { useSeo } from '@/hooks/useSeo'

const sel = (a: string[]) => a.map((v) => ({ value: v, label: v.replace('_', ' ') }))
function Reservations() {
  return <ResourceManager table="dining_reservations" title="Table requests" intro="Requests are not confirmed until you mark them confirmed." singular="Reservation" permission="enquiries.manage" searchCols={['name', 'email']} canDelete={false}
    defaults={{}} fields={[{ key: 'name', label: 'Name' }, { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone', nullable: true }, { key: 'reservation_date', label: 'Date', type: 'date' }, { key: 'reservation_time', label: 'Time', type: 'time' }, { key: 'party_size', label: 'Guests', type: 'number', min: 1 }, { key: 'occasion', label: 'Occasion', nullable: true }, { key: 'notes', label: 'Notes', type: 'textarea', nullable: true }, { key: 'status', label: 'Status', type: 'select', options: sel(['requested', 'confirmed', 'cancelled', 'completed', 'no_show']) }]}
    columns={[{ key: 'n', header: 'Guest', cell: (r) => <><span className="font-medium">{r.name}</span><br /><span className="text-xs text-muted">{r.phone}</span></> }, { key: 'd', header: 'When', cell: (r) => `${d(r.reservation_date)} ${r.reservation_time}` }, { key: 'p', header: 'Guests', cell: (r) => r.party_size }, { key: 's', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> }]} />
}
function Menus() {
  return <ResourceManager table="menus" title="Menus" singular="Menu" permission="content.write" order={[{ col: 'sort_order', asc: true }]}
    defaults={{ status: 'draft', sort_order: 0, description: null, image_path: null }} fields={[{ key: 'name', label: 'Name', required: true }, { key: 'description', label: 'Description', type: 'textarea', nullable: true }, { key: 'image_path', label: 'Image path / URL', nullable: true }, { key: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS }, { key: 'sort_order', label: 'Order', type: 'number' }]}
    columns={[{ key: 'n', header: 'Menu', cell: (r) => r.name }, { key: 's', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> }]} />
}
function Items() {
  const menus = useOptions('menus'), look = useLookup('menus')
  return <ResourceManager table="menu_items" title="Menu items" singular="Item" permission="content.write" searchCols={['name', 'section']} order={[{ col: 'sort_order', asc: true }]}
    defaults={{ sort_order: 0, dietary: [], price_minor: null, description: null }} fields={[{ key: 'menu_id', label: 'Menu', type: 'select', options: menus, required: true }, { key: 'section', label: 'Section', required: true }, { key: 'name', label: 'Name', required: true }, { key: 'description', label: 'Description', type: 'textarea', nullable: true }, { key: 'price_minor', label: 'Price', type: 'money', nullable: true }, { key: 'dietary', label: 'Dietary tags', type: 'list', hint: 'e.g. vegetarian, vegan' }, { key: 'sort_order', label: 'Order', type: 'number' }]}
    columns={[{ key: 'm', header: 'Menu', cell: (r) => look(r.menu_id) }, { key: 's', header: 'Section', cell: (r) => r.section }, { key: 'n', header: 'Item', cell: (r) => r.name }, { key: 'p', header: 'Price', align: 'right', cell: (r) => (r.price_minor != null ? m(r.price_minor) : '—') }]} />
}
function Enquiries() {
  return <ResourceManager table="enquiries" title="General enquiries" singular="Enquiry" permission="enquiries.manage" searchCols={['name', 'email', 'subject']} canDelete={false}
    defaults={{}} fields={[{ key: 'kind', label: 'Kind', type: 'select', options: sel(['general', 'private_dining', 'custom_getaway', 'corporate']) }, { key: 'name', label: 'Name' }, { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone', nullable: true }, { key: 'subject', label: 'Subject', nullable: true }, { key: 'message', label: 'Message', type: 'textarea' }, { key: 'status', label: 'Status', type: 'select', options: sel(['new', 'in_progress', 'resolved', 'spam']) }]}
    columns={[{ key: 'n', header: 'From', cell: (r) => <><span className="font-medium">{r.name}</span><br /><span className="text-xs text-muted">{r.email}</span></> }, { key: 'k', header: 'Kind', cell: (r) => r.kind.replace('_', ' ') }, { key: 'm', header: 'Message', className: 'max-w-xs truncate', cell: (r) => r.message }, { key: 's', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> }]} />
}
export default function DiningAdmin() {
  useSeo({ title: 'Admin · Dining', noindex: true })
  return <Tabs tabs={[{ id: 'r', label: 'Table requests', node: <Reservations /> }, { id: 'e', label: 'Enquiries', node: <Enquiries /> }, { id: 'm', label: 'Menus', node: <Menus /> }, { id: 'i', label: 'Menu items', node: <Items /> }]} />
}
