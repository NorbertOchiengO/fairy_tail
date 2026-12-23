import { ResourceManager } from '@/components/admin/ResourceManager'
import { ImageManager } from '@/components/admin/ImageManager'
import { StatusBadge } from '@/components/admin/AdminUi'
import { STATUS_OPTIONS, Tabs, m, useLookup, useOptions } from '@/components/admin/helpers'
import { useAuth } from '@/app/AuthProvider'
import { useSeo } from '@/hooks/useSeo'
import { fmtDate } from '@/lib/format'

function List() {
  const { can } = useAuth(), cats = useOptions('experience_categories'), pols = useOptions('cancellation_policies')
  return <ResourceManager table="experiences" title="Experiences" singular="Experience" permission="catalogue.write" slugFrom="name" searchCols={['name', 'summary']}
    defaults={{ status: 'draft', duration_minutes: 120, location: '', price_minor: 0, child_price_minor: null, min_participants: 1, max_participants: 10, min_age: null, includes: [], requirements: [], is_featured: false, sort_order: 0, cancellation_policy_id: null, category_id: null, seo_title: null, seo_description: null }}
    fields={[{ key: 'name', label: 'Name', required: true }, { key: 'category_id', label: 'Category', type: 'select', options: cats, nullable: true }, { key: 'summary', label: 'Summary', type: 'textarea', required: true }, { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'duration_minutes', label: 'Duration (min)', type: 'number', min: 15 }, { key: 'location', label: 'Meeting point' }, { key: 'price_minor', label: 'Adult price', type: 'money' }, { key: 'child_price_minor', label: 'Child price', type: 'money', nullable: true },
      { key: 'min_participants', label: 'Min participants', type: 'number', min: 1 }, { key: 'max_participants', label: 'Max participants', type: 'number', min: 1 }, { key: 'min_age', label: 'Minimum age', type: 'number', nullable: true },
      { key: 'includes', label: 'Includes', type: 'list' }, { key: 'requirements', label: 'What to bring / requirements', type: 'list' }, { key: 'cancellation_policy_id', label: 'Cancellation policy', type: 'select', options: pols, nullable: true },
      { key: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS }, { key: 'is_featured', label: 'Featured', type: 'boolean' }, { key: 'sort_order', label: 'Sort order', type: 'number' }]}
    columns={[{ key: 'n', header: 'Name', cell: (r) => <span className="font-medium">{r.name}</span> }, { key: 'p', header: 'Adult price', align: 'right', cell: (r) => m(r.price_minor) }, { key: 'c', header: 'Max group', cell: (r) => r.max_participants }, { key: 's', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> }]}
    renderExtra={(r) => <ImageManager table="experience_images" fk="experience_id" ownerId={r.id} canWrite={can('catalogue.write')} />} />
}
function Sessions() {
  const xs = useOptions('experiences'), look = useLookup('experiences')
  return <ResourceManager table="experience_sessions" title="Sessions" intro="Capacity is enforced in the database; reserved seats cannot exceed capacity." singular="Session" permission="catalogue.write" searchCols={[]} order={[{ col: 'starts_at', asc: false }]}
    defaults={{ capacity: 10, reserved_count: 0, price_override_minor: null, status: 'open' }}
    fields={[{ key: 'experience_id', label: 'Experience', type: 'select', options: xs, required: true }, { key: 'starts_at', label: 'Starts', type: 'datetime', required: true }, { key: 'ends_at', label: 'Ends', type: 'datetime', required: true }, { key: 'capacity', label: 'Capacity', type: 'number', min: 1 }, { key: 'price_override_minor', label: 'Price override (adult)', type: 'money', nullable: true }, { key: 'status', label: 'Status', type: 'select', options: [{ value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }, { value: 'cancelled', label: 'Cancelled' }] }]}
    columns={[{ key: 'x', header: 'Experience', cell: (r) => look(r.experience_id) }, { key: 'd', header: 'Starts', cell: (r) => fmtDate(r.starts_at, { dateStyle: 'medium', timeStyle: 'short' }) }, { key: 'c', header: 'Booked', cell: (r) => `${r.reserved_count} / ${r.capacity}` }, { key: 's', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> }]} />
}
export default function ExperiencesAdmin() {
  useSeo({ title: 'Admin · Experiences', noindex: true })
  return <Tabs tabs={[{ id: 'e', label: 'Experiences', node: <List /> }, { id: 's', label: 'Sessions', node: <Sessions /> }]} />
}
