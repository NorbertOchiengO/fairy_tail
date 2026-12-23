import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, Badge, Skeleton } from '@/components/ui/Feedback'
import { TextArea, TextField } from '@/components/ui/Field'
import { useToast } from '@/components/ui'
import { AdminHeader } from '@/components/admin/AdminUi'
import { useAuth } from '@/app/AuthProvider'
import { CONTENT_DEFAULTS, type ContentKey } from '@/config/contentDefaults'
import { api } from '@/services/api'
import { store } from '@/services/store'
import { eq } from '@/services/store/types'
import { useSeo } from '@/hooks/useSeo'
import { Tabs } from '@/components/admin/helpers'
import { ResourceManager } from '@/components/admin/ResourceManager'
import { StatusBadge } from '@/components/admin/AdminUi'
import { STATUS_OPTIONS } from '@/components/admin/helpers'

type Json = string | number | boolean | null | Json[] | { [k: string]: Json }
const LABELS: Record<string, string> = { 'home.hero': 'Homepage hero', 'home.story': 'Homepage story', 'home.promo': 'Homepage promo band', banner: 'Announcement banner', about: 'About page', contact: 'Contact page', footer: 'Footer', policies: 'Policies (privacy, terms…)', 'dining.intro': 'Dining intro', location: 'Location section' }
const label = (k: string) => k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())

function Editor({ value, onChange, name }: { value: Json; onChange: (v: Json) => void; name: string }) {
  if (typeof value === 'string') return value.length > 80 || value.includes('\n') ? <TextArea label={label(name)} rows={4} value={value} onChange={(e) => onChange(e.target.value)} /> : <TextField label={label(name)} value={value} onChange={(e) => onChange(e.target.value)} />
  if (typeof value === 'number') return <TextField label={label(name)} type="number" value={value} onChange={(e) => onChange(Number(e.target.value))} />
  if (typeof value === 'boolean') return <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />{label(name)}</label>
  if (value === null) return <TextField label={`${label(name)} (empty)`} value="" onChange={(e) => onChange(e.target.value === '' ? null : isNaN(Number(e.target.value)) ? e.target.value : Number(e.target.value))} hint="Leave empty for none" />
  if (Array.isArray(value)) {
    const proto = value[0]
    if (value.every((x) => typeof x === 'string')) return <TextArea label={label(name)} hint="One per line" rows={Math.min(8, value.length + 1)} value={(value as string[]).join('\n')} onChange={(e) => onChange(e.target.value.split('\n'))} />
    return <fieldset className="grid gap-3 rounded-lg border border-line p-4"><legend className="px-1 text-sm font-medium">{label(name)}</legend>
      {value.map((v, i) => <div key={i} className="grid gap-3 rounded border border-line/60 p-3"><Editor name={`${name} ${i + 1}`} value={v} onChange={(nv) => onChange(value.map((x, j) => (j === i ? nv : x)))} /><Button size="sm" variant="ghost" className="justify-self-start" icon={<Trash2 className="size-4" aria-hidden />} onClick={() => onChange(value.filter((_, j) => j !== i))}>Remove</Button></div>)}
      {proto !== undefined && <Button size="sm" variant="outline" className="justify-self-start" icon={<Plus className="size-4" aria-hidden />} onClick={() => onChange([...value, blank(proto)])}>Add</Button>}</fieldset>
  }
  const o = value as { [k: string]: Json }
  return <fieldset className="grid gap-4"><legend className="mb-1 text-sm font-medium">{name.includes(' ') || name.includes('.') ? label(name) : ''}</legend>{Object.entries(o).map(([k, v]) => <Editor key={k} name={k} value={v} onChange={(nv) => onChange({ ...o, [k]: nv })} />)}</fieldset>
}
const blank = (p: Json): Json => (typeof p === 'string' ? '' : typeof p === 'number' ? 0 : typeof p === 'boolean' ? false : Array.isArray(p) ? [] : p && typeof p === 'object' ? Object.fromEntries(Object.entries(p).map(([k, v]) => [k, blank(v)])) : null)

function Pages() {
  const { can } = useAuth(), qc = useQueryClient(), { toast } = useToast()
  const [key, setKey] = useState<ContentKey>('home.hero'), [draft, setDraft] = useState<Json | null>(null), [err, setErr] = useState<string | null>(null)
  const rows = useQuery({ queryKey: ['admin', 'site_content', key], queryFn: () => store.list('site_content', { filters: [eq('key', key)] }) })
  const draftRow = rows.data?.find((r) => r.status === 'draft'), pubRow = rows.data?.find((r) => r.status === 'published')
  const base = (draftRow?.content ?? pubRow?.content ?? {}) as Record<string, Json>
  const current = (draft ?? { ...(CONTENT_DEFAULTS[key] as unknown as Record<string, Json>), ...base }) as Json
  const write = can('content.write')
  const done = (m: string) => () => { toast(m); setDraft(null); setErr(null); void qc.invalidateQueries() }
  const fail = (e: unknown) => setErr(e instanceof Error ? e.message : 'Failed')
  const save = useMutation({ mutationFn: async () => { const content = current as Record<string, unknown>; if (draftRow) await store.update('site_content', draftRow.id, { content, updated_at: new Date().toISOString() }); else await store.insert('site_content', { key, status: 'draft', content, updated_by: null, updated_at: new Date().toISOString(), published_at: null }) }, onSuccess: done('Draft saved'), onError: fail })
  const publish = useMutation({ mutationFn: async () => { await save.mutateAsync(); await api.admin.publishContent(key) }, onSuccess: done('Published'), onError: fail })
  const discard = useMutation({ mutationFn: () => api.admin.discardDraftContent(key), onSuccess: done('Draft discarded'), onError: fail })
  return (
    <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
      <nav aria-label="Content sections"><ul className="grid gap-1">{(Object.keys(CONTENT_DEFAULTS) as ContentKey[]).map((k) => <li key={k}><button type="button" aria-current={k === key} onClick={() => { setKey(k); setDraft(null) }} className={`w-full rounded-lg px-3 py-2 text-left text-sm ${k === key ? 'bg-foreground/10 font-medium' : 'hover:bg-foreground/5'}`}>{LABELS[k] ?? k}</button></li>)}</ul></nav>
      <div>
        {rows.isLoading ? <Skeleton className="h-64" /> : <>
          <div className="mb-6 flex flex-wrap items-center gap-3"><h2 className="font-serif text-3xl">{LABELS[key]}</h2>{draftRow || draft ? <Badge tone="warning">Unpublished draft</Badge> : pubRow ? <Badge tone="success">Published</Badge> : <Badge>Using built-in defaults</Badge>}</div>
          {!write && <Alert tone="info" className="mb-4">Read-only: you don’t have content permission.</Alert>}
          <div className="grid gap-5"><fieldset disabled={!write}><Editor name="" value={current} onChange={setDraft} /></fieldset></div>
          {err && <Alert tone="danger" className="mt-4">{err}</Alert>}
          {write && <div className="sticky bottom-0 mt-8 flex flex-wrap gap-3 border-t border-line bg-background py-4"><Button variant="outline" loading={save.isPending} onClick={() => save.mutate()}>Save draft</Button><Button loading={publish.isPending} onClick={() => publish.mutate()}>Publish</Button>{(draftRow || draft) && <Button variant="ghost" onClick={() => (draftRow ? discard.mutate() : setDraft(null))}>Discard draft</Button>}</div>}
          <p className="mt-2 text-xs text-muted">Drafts are never shown to visitors. Publishing replaces the live version and is recorded in the audit log.</p></>}
      </div>
    </div>
  )
}
const sel = (a: string[]) => a.map((v) => ({ value: v, label: v }))
function Faqs() {
  return <ResourceManager table="faqs" title="FAQs" singular="FAQ" permission="content.write" searchCols={['question', 'category']} order={[{ col: 'sort_order', asc: true }]} defaults={{ status: 'draft', sort_order: 0, category: 'General' }}
    fields={[{ key: 'category', label: 'Category', required: true }, { key: 'question', label: 'Question', required: true }, { key: 'answer', label: 'Answer', type: 'textarea', required: true }, { key: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS }, { key: 'sort_order', label: 'Order', type: 'number' }]}
    columns={[{ key: 'c', header: 'Category', cell: (r) => r.category }, { key: 'q', header: 'Question', cell: (r) => r.question }, { key: 's', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> }]} />
}
function Gallery() {
  return <ResourceManager table="galleries" title="Gallery categories" singular="Gallery" permission="content.write" order={[{ col: 'sort_order', asc: true }]} defaults={{ sort_order: 0, description: null }} slugFrom="name"
    fields={[{ key: 'name', label: 'Name', required: true }, { key: 'description', label: 'Description', nullable: true }, { key: 'sort_order', label: 'Order', type: 'number' }]} columns={[{ key: 'n', header: 'Name', cell: (r) => r.name }]} />
}
function GalleryImages() {
  const { can } = useAuth()
  return <ResourceManager table="gallery_images" title="Gallery images" intro="Add an image by path/URL (or upload via catalogue image managers). " singular="Image" permission="content.write" searchCols={['alt', 'caption']} order={[{ col: 'sort_order', asc: true }]}
    defaults={{ status: 'draft', is_cover: false, is_featured: false, sort_order: 0, width: null, height: null, caption: null }}
    fields={[{ key: 'gallery_id', label: 'Gallery id', required: true, hint: 'Copy from the Gallery categories tab (id)' }, { key: 'storage_path', label: 'Image path / URL', required: true }, { key: 'alt', label: 'Alt text', required: true }, { key: 'caption', label: 'Caption', nullable: true }, { key: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS }, { key: 'is_featured', label: 'Featured on homepage', type: 'boolean' }, { key: 'sort_order', label: 'Order', type: 'number' }]}
    columns={[{ key: 'a', header: 'Alt', cell: (r) => r.alt }, { key: 'p', header: 'Path', className: 'max-w-xs truncate', cell: (r) => r.storage_path.startsWith('data:') ? 'uploaded file' : r.storage_path }, { key: 's', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> }]} canDelete={can('content.write')} />
}
function Reviews() {
  return <ResourceManager table="reviews" title="Reviews" intro="Moderate guest reviews. Only published reviews are shown." singular="Review" permission="content.write" searchCols={['author_name', 'body']} defaults={{}}
    fields={[{ key: 'author_name', label: 'Author' }, { key: 'rating', label: 'Rating', type: 'number', min: 1, max: 5 }, { key: 'title', label: 'Title', nullable: true }, { key: 'body', label: 'Review', type: 'textarea' }, { key: 'status', label: 'Status', type: 'select', options: sel(['pending', 'published', 'rejected']) }]}
    columns={[{ key: 'a', header: 'Author', cell: (r) => r.author_name }, { key: 'r', header: 'Rating', cell: (r) => `${r.rating}/5` }, { key: 'b', header: 'Review', className: 'max-w-sm truncate', cell: (r) => r.body }, { key: 's', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> }]} />
}
export default function ContentAdmin() {
  useSeo({ title: 'Admin · Content', noindex: true })
  return <div><AdminHeader title="Content" intro="Edit website content as drafts, then publish." /><Tabs tabs={[{ id: 'p', label: 'Pages & sections', node: <Pages /> }, { id: 'f', label: 'FAQs', node: <Faqs /> }, { id: 'r', label: 'Reviews', node: <Reviews /> }, { id: 'g', label: 'Gallery', node: <Gallery /> }, { id: 'gi', label: 'Gallery images', node: <GalleryImages /> }]} /></div>
}
