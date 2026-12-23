import type { PostgrestFilterBuilder } from '@supabase/postgrest-js'
import { requireSupabase } from '@/lib/supabase'
import type { TableName, Tables } from '@/types/db'
import { PK, type DataStore, type Filter, type ListOptions } from './types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Q = PostgrestFilterBuilder<any, any, any, any, any, any, any>

function applyFilters(q: Q, filters: Filter[] = []): Q {
  let out = q
  for (const f of filters) {
    switch (f.op) {
      case 'eq': out = f.value === null ? out.is(f.col, null) : out.eq(f.col, f.value as never); break
      case 'neq': out = out.neq(f.col, f.value as never); break
      case 'in': out = out.in(f.col, f.value as never[]); break
      case 'gt': out = out.gt(f.col, f.value as never); break
      case 'gte': out = out.gte(f.col, f.value as never); break
      case 'lt': out = out.lt(f.col, f.value as never); break
      case 'lte': out = out.lte(f.col, f.value as never); break
      case 'is': out = out.is(f.col, f.value as never); break
      case 'ilike': out = out.ilike(f.col, `%${String(f.value).replace(/[%,]/g, '')}%`); break
      case 'contains': out = out.contains(f.col, f.value as never[]); break
    }
  }
  return out
}
function fail(table: string, error: { message: string } | null): never {
  throw new Error(error?.message ?? `Request to ${table} failed`)
}
const pkMatch = (table: TableName, id: string) => ({ col: PK[table][0], op: 'eq' as const, value: id })

export const supabaseStore: DataStore = {
  async list(table, opts: ListOptions = {}) {
    let q = requireSupabase().from(table).select('*') as unknown as Q
    q = applyFilters(q, opts.filters)
    if (opts.search?.q) {
      const s = opts.search.q.replace(/[%,()]/g, ' ')
      q = q.or(opts.search.cols.map((c) => `${c}.ilike.%${s}%`).join(','))
    }
    for (const o of opts.order ?? []) q = q.order(o.col, { ascending: o.asc !== false })
    if (opts.limit != null) q = q.range(opts.offset ?? 0, (opts.offset ?? 0) + opts.limit - 1)
    const { data, error } = await q
    if (error) fail(table, error)
    return (data ?? []) as Tables[typeof table][]
  },
  async get(table, id) { return supabaseStore.first(table, [pkMatch(table, id)]) },
  async first(table, filters) {
    const q = applyFilters(requireSupabase().from(table).select('*') as unknown as Q, filters).limit(1).maybeSingle()
    const { data, error } = await q
    if (error) fail(table, error)
    return (data ?? null) as Tables[typeof table] | null
  },
  async count(table, filters) {
    const q = applyFilters(requireSupabase().from(table).select('*', { count: 'exact', head: true }) as unknown as Q, filters)
    const { count, error } = await q
    if (error) fail(table, error)
    return count ?? 0
  },
  async insert(table, row) {
    const { data, error } = await requireSupabase().from(table).insert(row as never).select().single()
    if (error) fail(table, error)
    return data as Tables[typeof table]
  },
  async insertMany(table, rows) {
    if (!rows.length) return []
    const { data, error } = await requireSupabase().from(table).insert(rows as never).select()
    if (error) fail(table, error)
    return (data ?? []) as Tables[typeof table][]
  },
  async update(table, id, patch) {
    const q = applyFilters(requireSupabase().from(table).update(patch as never) as unknown as Q, [pkMatch(table, id)]).select().single()
    const { data, error } = await q
    if (error) fail(table, error)
    return data as Tables[typeof table]
  },
  async updateWhere(table, filters, patch) {
    const q = applyFilters(requireSupabase().from(table).update(patch as never) as unknown as Q, filters).select()
    const { data, error } = await q
    if (error) fail(table, error)
    return data?.length ?? 0
  },
  async upsert(table, row) {
    const { data, error } = await requireSupabase().from(table).upsert(row as never, { onConflict: PK[table].join(',') }).select().single()
    if (error) fail(table, error)
    return data as Tables[typeof table]
  },
  async remove(table, id) {
    const { error } = await applyFilters(requireSupabase().from(table).delete() as unknown as Q, [pkMatch(table, id)])
    if (error) fail(table, error)
  },
  async removeWhere(table, filters) {
    const { data, error } = await applyFilters(requireSupabase().from(table).delete() as unknown as Q, filters).select()
    if (error) fail(table, error)
    return data?.length ?? 0
  },
  subscribe(table, cb) {
    const sb = requireSupabase()
    const ch = sb.channel(`rt-${table}-${Math.random().toString(36).slice(2)}`).on('postgres_changes', { event: '*', schema: 'public', table }, () => cb()).subscribe()
    return () => { void sb.removeChannel(ch) }
  },
}
