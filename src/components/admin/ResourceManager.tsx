import { useMemo, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Alert, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { CheckboxField, SelectField, TextArea, TextField } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui'
import { useAuth } from '@/app/AuthProvider'
import { store } from '@/services/store'
import { AdminHeader, DataTable, type Col } from './AdminUi'
import type { TableName, Tables } from '@/types/db'
import type { Permission } from '@shared/types.ts'

export type FieldType = 'text' | 'textarea' | 'number' | 'money' | 'select' | 'boolean' | 'list' | 'date' | 'datetime' | 'multiselect' | 'time' | 'json'
export interface FieldDef { key: string; label: string; type?: FieldType; required?: boolean; options?: { value: string; label: string }[]; hint?: string; span?: 2; min?: number; max?: number; nullable?: boolean }
type Row = Record<string, unknown> & { id: string }

const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const toInput = (f: FieldDef, v: unknown): unknown => f.type === 'money' ? (v == null ? '' : String(Number(v) / 100)) : f.type === 'json' ? JSON.stringify(v ?? [], null, 2) : f.type === 'list' ? (Array.isArray(v) ? v.join('\n') : '') : f.type === 'datetime' ? (typeof v === 'string' ? v.slice(0, 16) : '') : v ?? (f.type === 'boolean' ? false : f.type === 'multiselect' ? [] : '')
function fromInput(f: FieldDef, v: unknown): unknown {
  if (f.type === 'money') return v === '' || v == null ? (f.nullable ? null : 0) : Math.round(Number(v) * 100)
  if (f.type === 'number') return v === '' || v == null ? (f.nullable ? null : 0) : Number(v)
  if (f.type === 'json') { try { return JSON.parse(String(v ?? '[]')) } catch { throw new Error(`${f.label} is not valid JSON.`) } }
  if (f.type === 'list') return String(v ?? '').split('\n').map((s) => s.trim()).filter(Boolean)
  if (f.type === 'datetime') return v ? new Date(String(v)).toISOString() : null
  if (typeof v === 'string' && v === '' && (f.nullable || f.type === 'date' || f.type === 'select')) return f.nullable || f.type === 'date' ? null : v
  return v
}

/** Config-driven CRUD for any table. Writes go through RLS (staff-only); permission only gates the UI. */
export function ResourceManager<K extends TableName>({ table, title, intro, singular, fields, columns, permission, defaults, searchCols = ['name'], slugFrom, order, extraActions, renderExtra, canDelete = true, filter }: {
  table: K; title: string; intro?: string; singular: string; fields: FieldDef[]; columns: Col<Tables[K] & Row>[]; permission: Permission
  defaults: Partial<Tables[K]>; searchCols?: string[]; slugFrom?: string; order?: { col: string; asc?: boolean }[]
  extraActions?: ReactNode; renderExtra?: (row: Tables[K] & Row) => ReactNode; canDelete?: boolean; filter?: (r: Tables[K] & Row) => boolean
}) {
  const { can } = useAuth(), qc = useQueryClient(), { toast } = useToast()
  const canWrite = can(permission)
  const [q, setQ] = useState(''), [editing, setEditing] = useState<Row | 'new' | null>(null), [values, setValues] = useState<Record<string, unknown>>({}), [error, setError] = useState<string | null>(null)
  const list = useQuery({ queryKey: ['admin', table], queryFn: () => store.list(table, { order: order ?? [{ col: 'created_at', asc: false }] }) as unknown as Promise<(Tables[K] & Row)[]> })
  const rows = useMemo(() => (list.data ?? []).filter((r) => (filter ? filter(r) : true) && (!q || searchCols.some((c) => String(r[c] ?? '').toLowerCase().includes(q.toLowerCase())))), [list.data, q, searchCols, filter])

  const open = (r: Row | 'new') => { setError(null); const base = r === 'new' ? (defaults as unknown as Row) : r; setValues(Object.fromEntries(fields.map((f) => [f.key, toInput(f, base[f.key])]))); setEditing(r) }
  const save = useMutation({
    mutationFn: async () => {
      for (const f of fields) if (f.required && (values[f.key] === '' || values[f.key] == null)) throw new Error(`${f.label} is required.`)
      const patch: Record<string, unknown> = Object.fromEntries(fields.map((f) => [f.key, fromInput(f, values[f.key])]))
      if (slugFrom && (editing === 'new' || !patch.slug)) patch.slug = slugify(String(values[slugFrom] ?? ''))
      if (editing === 'new') return store.insert(table, { ...defaults, ...patch } as never)
      return store.update(table, (editing as Row).id, patch as never)
    },
    onSuccess: () => { toast(`${singular} saved`); setEditing(null); void qc.invalidateQueries() },
    onError: (e) => setError(e instanceof Error ? e.message : 'Could not save.'),
  })
  const del = useMutation({ mutationFn: (id: string) => store.remove(table, id), onSuccess: () => { toast(`${singular} deleted`); setEditing(null); void qc.invalidateQueries() }, onError: (e) => setError(e instanceof Error ? e.message : 'Could not delete (it may be referenced by bookings — archive it instead).') })
  const set = (k: string, v: unknown) => setValues((s) => ({ ...s, [k]: v }))
  const cur = editing && editing !== 'new' ? (editing as Tables[K] & Row) : null

  return (
    <div>
      <AdminHeader title={title} intro={intro} actions={<>{extraActions}{canWrite && <Button icon={<Plus className="size-4" aria-hidden />} onClick={() => open('new')}>New {singular}</Button>}</>} />
      {!canWrite && <Alert tone="info" className="mb-6">You have read-only access to this section.</Alert>}
      <div className="relative mb-5 max-w-sm"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden /><input aria-label={`Search ${title}`} placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} className="h-10 w-full rounded-lg border border-line bg-transparent pl-9 pr-3 text-sm" /></div>
      {list.isLoading ? <Skeleton className="h-64" /> : list.error ? <ErrorState error={list.error} onRetry={() => void list.refetch()} /> : <DataTable rows={rows} cols={columns} caption={title} onRow={open} empty={`No ${title.toLowerCase()} found.`} />}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? `New ${singular}` : `Edit ${singular}`} wide>
        <form onSubmit={(e) => { e.preventDefault(); setError(null); save.mutate() }} className="grid gap-4 sm:grid-cols-2" noValidate>
          {fields.map((f) => {
            const id = `f-${f.key}`, v = values[f.key], span = f.span === 2 || f.type === 'textarea' || f.type === 'list' || f.type === 'multiselect' ? 'sm:col-span-2' : ''
            const common = { label: f.label + (f.required ? ' *' : ''), hint: f.hint, disabled: !canWrite }
            return <div key={f.key} className={span}>
              {f.type === 'textarea' || f.type === 'json' ? <TextArea {...common} rows={4} value={String(v ?? '')} onChange={(e) => set(f.key, e.target.value)} />
                : f.type === 'list' ? <TextArea {...common} rows={4} hint={f.hint ?? 'One per line'} value={String(v ?? '')} onChange={(e) => set(f.key, e.target.value)} />
                : f.type === 'select' ? <SelectField {...common} value={String(v ?? '')} onChange={(e) => set(f.key, e.target.value)}>{f.nullable && <option value="">—</option>}{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</SelectField>
                : f.type === 'boolean' ? <CheckboxField label={f.label} disabled={!canWrite} checked={Boolean(v)} onChange={(e) => set(f.key, e.target.checked)} />
                : f.type === 'multiselect' ? <fieldset><legend className="mb-2 text-sm font-medium">{f.label}</legend><div className="flex flex-wrap gap-4">{f.options?.map((o) => <CheckboxField key={o.value} label={o.label} disabled={!canWrite} checked={(Array.isArray(v) ? (v as string[]) : []).includes(o.value)} onChange={(e) => set(f.key, e.target.checked ? [...(Array.isArray(v) ? (v as string[]) : []), o.value] : (Array.isArray(v) ? (v as string[]) : []).filter((x) => x !== o.value))} />)}</div></fieldset>
                : <TextField id={id} {...common} type={f.type === 'number' || f.type === 'money' ? 'number' : f.type === 'datetime' ? 'datetime-local' : f.type ?? 'text'} step={f.type === 'money' ? '0.01' : undefined} min={f.min} max={f.max} value={String(v ?? '')} onChange={(e) => set(f.key, e.target.value)} />}
            </div>
          })}
          {cur && renderExtra && <div className="sm:col-span-2 border-t border-line pt-4">{renderExtra(cur)}</div>}
          {error && <div className="sm:col-span-2"><Alert tone="danger">{error}</Alert></div>}
          <div className="flex flex-wrap justify-between gap-3 sm:col-span-2">
            <div>{cur && canWrite && canDelete && <Button variant="danger" loading={del.isPending} onClick={() => window.confirm(`Delete this ${singular.toLowerCase()}? This cannot be undone.`) && del.mutate(cur.id)}>Delete</Button>}</div>
            <div className="flex gap-3"><Button variant="ghost" onClick={() => setEditing(null)}>Close</Button>{canWrite && <Button type="submit" loading={save.isPending}>Save</Button>}</div>
          </div>
        </form>
      </Modal>
    </div>
  )
}
