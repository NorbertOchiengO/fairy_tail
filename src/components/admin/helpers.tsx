import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { store } from '@/services/store'
import { money, fmtDate } from '@/lib/format'
import type { TableName } from '@/types/db'
import type { Col } from './AdminUi'

export function useOptions(table: TableName, label = 'name') {
  const q = useQuery({ queryKey: ['admin-options', table], queryFn: () => store.list(table) as unknown as Promise<Record<string, unknown>[]> })
  return (q.data ?? []).map((r) => ({ value: String(r.id), label: String(r[label] ?? r.id) }))
}
export const useLookup = (table: TableName, label = 'name') => { const o = useOptions(table, label); return (id: unknown) => o.find((x) => x.value === id)?.label ?? '—' }
export const STATUS_OPTIONS = [{ value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }, { value: 'archived', label: 'Archived' }]
export const m = (minor: unknown) => money(minor as number)
export const d = (v: unknown) => fmtDate(v as string)
export function Tabs({ tabs }: { tabs: { id: string; label: string; node: ReactNode }[] }) {
  const [a, setA] = useState(tabs[0]!.id)
  return (<div><div role="tablist" aria-label="Sections" className="mb-8 flex gap-1 overflow-x-auto border-b border-line">{tabs.map((t) => <button key={t.id} role="tab" id={`tab-${t.id}`} aria-selected={a === t.id} aria-controls={`panel-${t.id}`} onClick={() => setA(t.id)} className={`shrink-0 border-b-2 px-4 py-3 text-sm font-medium ${a === t.id ? 'border-[var(--accent-fill)] text-foreground' : 'border-transparent text-muted hover:text-foreground'}`}>{t.label}</button>)}</div>
    {tabs.map((t) => a === t.id && <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`}>{t.node}</div>)}</div>)
}
export type { Col }
