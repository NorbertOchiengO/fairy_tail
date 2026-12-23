// In-browser DEMO data store. Mimics the Supabase tables 1:1 (same names/columns) and persists to
// localStorage so the whole application (including admin and booking) can be exercised without a backend.
// It is NOT secure and is never used when Supabase credentials are configured.
import { buildSeed } from '@/data/seed'
import { buildDemoOperations } from '@/data/demoOps'
import type { TableName, Tables } from '@/types/db'
import { PK, type DataStore, type Filter, type ListOptions } from './types'

const KEY = 'ft-demo-db-v4'
type Db = { [K in TableName]?: Tables[K][] } & Record<string, unknown[]>

let db: Db | null = null
const listeners = new Map<string, Set<() => void>>()

function load(): Db {
  if (db) return db
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      db = JSON.parse(raw) as Db
      return db
    }
  } catch { /* ignore corrupt storage */ }
  const seed = buildSeed(new Date())
  db = { ...seed, ...buildDemoOperations(new Date(), seed) } as Db
  persist()
  return db
}
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db))
  } catch { /* quota or privacy mode: keep in memory only */ }
}
export function resetDemoDatabase() {
  db = null
  try { localStorage.removeItem(KEY) } catch { /* ignore */ }
  load()
  for (const set of listeners.values()) set.forEach((cb) => cb())
}
function emit(table: string) {
  listeners.get(table)?.forEach((cb) => cb())
}
function rows<K extends TableName>(table: K): Tables[K][] {
  const d = load()
  if (!d[table]) d[table] = [] as never
  return d[table] as unknown as Tables[K][]
}
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(16)}-0000-4000-8000-${Math.random().toString(16).slice(2, 14).padEnd(12, '0')}`)

function matches(row: Record<string, unknown>, f: Filter): boolean {
  const v = row[f.col]
  switch (f.op) {
    case 'eq': return v === f.value || (v == null && f.value == null)
    case 'neq': return v !== f.value
    case 'in': return (f.value as unknown[]).includes(v)
    case 'gt': return v != null && (v as string | number) > (f.value as string | number)
    case 'gte': return v != null && (v as string | number) >= (f.value as string | number)
    case 'lt': return v != null && (v as string | number) < (f.value as string | number)
    case 'lte': return v != null && (v as string | number) <= (f.value as string | number)
    case 'is': return f.value === null ? v == null : v === f.value
    case 'ilike': return String(v ?? '').toLowerCase().includes(String(f.value).replace(/%/g, '').toLowerCase())
    case 'contains': return Array.isArray(v) && (f.value as unknown[]).every((x) => v.includes(x))
  }
}
function apply<K extends TableName>(table: K, opts: ListOptions = {}): Tables[K][] {
  let out = [...rows(table)] as unknown as Record<string, unknown>[]
  for (const f of opts.filters ?? []) out = out.filter((r) => matches(r, f))
  if (opts.search?.q) {
    const q = opts.search.q.toLowerCase()
    out = out.filter((r) => opts.search!.cols.some((c) => String(r[c] ?? '').toLowerCase().includes(q)))
  }
  for (const o of [...(opts.order ?? [])].reverse()) {
    out.sort((a, b) => {
      const x = a[o.col] as string | number | null
      const y = b[o.col] as string | number | null
      if (x == null && y == null) return 0
      if (x == null) return 1
      if (y == null) return -1
      return (x < y ? -1 : x > y ? 1 : 0) * (o.asc === false ? -1 : 1)
    })
  }
  if (opts.offset) out = out.slice(opts.offset)
  if (opts.limit != null) out = out.slice(0, opts.limit)
  return out.map((r) => ({ ...r })) as unknown as Tables[K][]
}
function stamp<K extends TableName>(table: K, row: Partial<Tables[K]>, isNew: boolean): Tables[K] {
  const r = { ...row } as Record<string, unknown>
  const now = new Date().toISOString()
  if (isNew && PK[table].length === 1 && PK[table][0] === 'id' && !r.id) r.id = uuid()
  if (isNew && 'created_at' in sampleKeys(table) && !r.created_at) r.created_at = now
  if ('updated_at' in sampleKeys(table)) r.updated_at = now
  return r as unknown as Tables[K]
}
function sampleKeys(table: TableName): Record<string, true> {
  const first = (rows(table)[0] ?? {}) as unknown as Record<string, unknown>
  const keys: Record<string, true> = {}
  for (const k of Object.keys(first)) keys[k] = true
  // tables that are empty at first still need timestamps
  const withCreated = new Set(['bookings', 'payments', 'refunds', 'dining_reservations', 'enquiries', 'event_enquiries', 'booking_status_history', 'inventory_holds', 'payment_attempts', 'payment_webhook_events', 'notifications', 'audit_logs', 'favourites', 'unit_blocks', 'promotion_redemptions', 'booking_guests', 'booking_items', 'reviews', 'profiles', 'user_roles'])
  const withUpdated = new Set(['bookings', 'payments', 'refunds', 'dining_reservations', 'enquiries', 'event_enquiries', 'profiles', 'reviews'])
  if (withCreated.has(table)) keys.created_at = true
  if (withUpdated.has(table)) keys.updated_at = true
  return keys
}
function pkFilters<K extends TableName>(table: K, row: Record<string, unknown>): Filter[] {
  return PK[table].map((c) => ({ col: c, op: 'eq' as const, value: row[c] }))
}

export const demoStore: DataStore = {
  async list(table, opts) { return apply(table, opts) },
  async get(table, id) { return (apply(table, { filters: [{ col: PK[table][0], op: 'eq', value: id }], limit: 1 })[0] ?? null) },
  async first(table, filters) { return apply(table, { filters, limit: 1 })[0] ?? null },
  async count(table, filters) { return apply(table, { filters }).length },
  async insert(table, row) {
    const r = stamp(table, row, true)
    const existing = PK[table].every((c) => (r as unknown as Record<string, unknown>)[c] != null) ? apply(table, { filters: pkFilters(table, r as unknown as Record<string, unknown>) }) : []
    if (existing.length) throw new Error(`Duplicate key in ${table}`)
    rows(table).push(r)
    persist(); emit(table)
    return { ...r }
  },
  async insertMany(table, list) { const out = []; for (const r of list) out.push(await demoStore.insert(table, r)); return out },
  async update(table, id, patch) {
    const arr = rows(table) as unknown as unknown as Record<string, unknown>[]
    const i = arr.findIndex((r) => r[PK[table][0]] === id)
    if (i < 0) throw new Error(`${table} row not found`)
    arr[i] = { ...arr[i], ...stamp(table, patch, false) }
    persist(); emit(table)
    return { ...arr[i] } as unknown as Tables[typeof table]
  },
  async updateWhere(table, filters, patch) {
    const arr = rows(table) as unknown as unknown as Record<string, unknown>[]
    let n = 0
    arr.forEach((r, i) => { if (filters.every((f) => matches(r, f))) { arr[i] = { ...r, ...stamp(table, patch, false) }; n++ } })
    persist(); if (n) emit(table)
    return n
  },
  async upsert(table, row) {
    const keyed = PK[table].every((c) => (row as unknown as Record<string, unknown>)[c] != null)
    if (keyed) {
      const existing = apply(table, { filters: pkFilters(table, row as unknown as Record<string, unknown>), limit: 1 })[0]
      if (existing) return demoStore.updateWhere(table, pkFilters(table, row as unknown as Record<string, unknown>), row).then(async () => (await demoStore.first(table, pkFilters(table, row as unknown as Record<string, unknown>)))!)
    }
    return demoStore.insert(table, row)
  },
  async remove(table, id) {
    const arr = rows(table) as unknown as unknown as Record<string, unknown>[]
    const i = arr.findIndex((r) => r[PK[table][0]] === id)
    if (i >= 0) { arr.splice(i, 1); persist(); emit(table) }
  },
  async removeWhere(table, filters) {
    const arr = rows(table) as unknown as unknown as Record<string, unknown>[]
    const keep = arr.filter((r) => !filters.every((f) => matches(r, f)))
    const n = arr.length - keep.length
    ;(load() as Record<string, unknown[]>)[table] = keep
    persist(); if (n) emit(table)
    return n
  },
  subscribe(table, cb) {
    if (!listeners.has(table)) listeners.set(table, new Set())
    listeners.get(table)!.add(cb)
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) { db = null; cb() } }
    window.addEventListener('storage', onStorage)
    return () => { listeners.get(table)?.delete(cb); window.removeEventListener('storage', onStorage) }
  },
}
