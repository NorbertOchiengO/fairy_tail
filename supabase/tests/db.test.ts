// @vitest-environment node
// Executes the REAL SQL migrations + seed on Postgres (PGlite) with minimal Supabase shims (auth.uid(), roles, storage).
// This proves the schema, constraints, RPCs and RLS policies behave as designed. It is NOT a test against hosted Supabase.
import { beforeAll, describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(__dirname, '..')
let db: PGlite
const ADMIN = '00000000-0000-4000-8000-0000000000a1', CUST = '00000000-0000-4000-8000-0000000000c1', OTHER = '00000000-0000-4000-8000-0000000000c2'

/** Run `fn` as an API role with a JWT subject, inside a transaction that is rolled back unless commit. */
async function as<T>(role: 'anon' | 'authenticated' | 'service_role', sub: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${sub ?? ''}', false), set_config('request.jwt.claim.role', '${role}', false)`)
  try { return await fn() } finally { await db.exec('reset role') }
}
const q = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => db.query<T>(sql, params).then((r) => r.rows)
const reject = async (p: Promise<unknown>) => { try { await p } catch (e) { return (e as Error).message } throw new Error('expected rejection') }

beforeAll(async () => {
  db = new PGlite({ extensions: { btree_gist } })
  await db.exec(`create schema auth; create schema storage;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}', created_at timestamptz default now());
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create function auth.role() returns text language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), 'anon') $$;
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
    alter table storage.objects enable row level security;
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;`)
  for (const f of readdirSync(resolve(root, 'migrations')).sort()) await db.exec(readFileSync(resolve(root, 'migrations', f), 'utf8'))
  await db.exec(readFileSync(resolve(root, 'seed.sql'), 'utf8'))
  await db.exec(`insert into auth.users (id, email) values ('${ADMIN}','admin@t.test'), ('${CUST}','c1@t.test'), ('${OTHER}','c2@t.test')`) // handle_new_user trigger creates profiles
  await db.exec(`insert into user_roles (user_id, role) values ('${ADMIN}','super_admin')`)
}, 120_000)

const booking = async (over: Record<string, unknown> = {}) => {
  const [u] = await q<{ id: string; accommodation_id: string }>(`select id, accommodation_id from accommodation_units where status='active' order by id limit 1`)
  const ref = 'FT-' + Math.random().toString(36).slice(2, 10).toUpperCase()
  const p = { booking: { category: 'accommodation', reference: ref, guest_name: 'T Guest', guest_email: 'G@T.test', subtotal_minor: 100000, discount_minor: 0, service_charge_minor: 0, tax_minor: 0, total_minor: 100000, deposit_minor: 30000, start_date: '2031-05-01', end_date: '2031-05-04', hold_minutes: 30, user_id: CUST, ...over },
    accommodation: { accommodation_id: u!.accommodation_id, rooms: 1, check_in: '2031-05-01', check_out: '2031-05-04', adults: 2, children: 0, per_room_total_minor: 100000, description: 'Test stay' } }
  return { p, unit: u! }
}

describe('schema & seed', () => {
  it('creates 48 tables, all with RLS enabled', async () => {
    const [{ n }] = await q<{ n: number }>(`select count(*)::int n from pg_tables where schemaname='public'`)
    expect(n).toBe(48)
    expect(await q(`select tablename from pg_tables where schemaname='public' and not rowsecurity`)).toEqual([])
  })
})

describe('inventory & double booking', () => {
  it('create_booking_with_holds holds a unit and the booking awaits payment', async () => {
    const { p } = await booking()
    const r = (await q<{ r: { booking: { status: string; id: string } } }>(`select create_booking_with_holds($1::jsonb) r`, [JSON.stringify(p)]))[0]!.r
    expect(r.booking.status).toBe('awaiting_payment')
    expect((await q(`select 1 from inventory_holds where booking_id=$1 and status='active'`, [r.booking.id])).length).toBe(1)
  })
  it('refuses a second booking for the same unit-nights when no unit is free (FT001)', async () => {
    const [{ n }] = await q<{ n: number }>(`select count(*)::int n from accommodation_units where status='active' and accommodation_id = (select accommodation_id from accommodation_units where status='active' order by id limit 1)`)
    const results: string[] = []
    for (let i = 0; i < n + 1; i++) { const { p } = await booking({ start_date: '2031-06-01', end_date: '2031-06-03' }); (p.accommodation as unknown as Record<string, string>).check_in = '2031-06-01'; (p.accommodation as unknown as Record<string, string>).check_out = '2031-06-03'
      try { await q(`select create_booking_with_holds($1::jsonb)`, [JSON.stringify(p)]); results.push('ok') } catch (e) { results.push((e as Error).message) } }
    expect(results.filter((x) => x === 'ok')).toHaveLength(n)
    expect(results.at(-1)).toMatch(/unavailable/)
  })
  it('the exclusion constraint rejects overlapping live holds even if the RPC were bypassed', async () => {
    const [u] = await q<{ id: string }>(`select id from accommodation_units order by id desc limit 1`)
    const [b] = await q<{ id: string }>(`select id from bookings limit 1`)
    await db.exec(`insert into inventory_holds (booking_id, kind, unit_id, start_date, end_date, status) values ('${b!.id}','unit','${u!.id}','2032-01-01','2032-01-05','active')`)
    const msg = await reject(db.exec(`insert into inventory_holds (booking_id, kind, unit_id, start_date, end_date, status) values ('${b!.id}','unit','${u!.id}','2032-01-04','2032-01-08','active')`))
    expect(msg).toMatch(/inventory_holds_no_unit_overlap|exclusion/)
    await db.exec(`insert into inventory_holds (booking_id, kind, unit_id, start_date, end_date, status) values ('${b!.id}','unit','${u!.id}','2032-01-05','2032-01-08','active')`) // back-to-back is allowed
  })
  it('experience capacity cannot be exceeded', async () => {
    const [s] = await q<{ id: string; experience_id: string; capacity: number }>(`select id, experience_id, capacity from experience_sessions where status='open' and reserved_count=0 order by starts_at limit 1`)
    const mk = (qty: number) => JSON.stringify({ booking: { category: 'experience', reference: 'FT-' + Math.random().toString(36).slice(2, 10).toUpperCase(), guest_name: 'E', guest_email: 'e@t.test', subtotal_minor: 1, discount_minor: 0, service_charge_minor: 0, tax_minor: 0, total_minor: 1, deposit_minor: 1, start_date: '2031-01-01' }, experience: { session_id: s!.id, experience_id: s!.experience_id, quantity: qty, adults: qty, children: 0, unit_price_minor: 1, total_minor: 1 } })
    expect(await reject(q(`select create_booking_with_holds($1::jsonb)`, [mk(s!.capacity + 1)]))).toMatch(/unavailable/)
    await q(`select create_booking_with_holds($1::jsonb)`, [mk(s!.capacity)])
    expect(await reject(q(`select create_booking_with_holds($1::jsonb)`, [mk(1)]))).toMatch(/unavailable/)
    expect(await reject(db.exec(`update experience_sessions set reserved_count = capacity + 1 where id='${s!.id}'`))).toBeTruthy()
  })
  it('expired holds release inventory', async () => {
    const { p } = await booking({ start_date: '2031-09-01', end_date: '2031-09-03', hold_minutes: -5 }); (p.accommodation as unknown as Record<string, string>).check_in = '2031-09-01'; (p.accommodation as unknown as Record<string, string>).check_out = '2031-09-03'
    const id = (await q<{ r: { booking: { id: string } } }>(`select create_booking_with_holds($1::jsonb) r`, [JSON.stringify(p)]))[0]!.r.booking.id
    await q(`select expire_inventory_holds()`)
    expect((await q<{ status: string }>(`select status from bookings where id=$1`, [id]))[0]!.status).toBe('expired')
    expect((await q(`select 1 from inventory_holds where booking_id=$1 and status='active'`, [id])).length).toBe(0)
  })
})

describe('payments', () => {
  it('apply_payment_result is idempotent and confirms exactly once', async () => {
    const { p } = await booking({ start_date: '2031-10-01', end_date: '2031-10-03', total_minor: 50000, deposit_minor: 50000 }); (p.accommodation as unknown as Record<string, string>).check_in = '2031-10-01'; (p.accommodation as unknown as Record<string, string>).check_out = '2031-10-03'
    const bid = (await q<{ r: { booking: { id: string } } }>(`select create_booking_with_holds($1::jsonb) r`, [JSON.stringify(p)]))[0]!.r.booking.id
    const [{ id: pid }] = await q<{ id: string }>(`insert into payments (booking_id, provider, method, kind, amount_minor, idempotency_key, is_sandbox) values ($1,'sandbox','mpesa','full',50000,$2,true) returning id`, [bid, 'k-' + bid])
    const first = (await q<{ r: { duplicate: boolean } }>(`select apply_payment_result($1,'succeeded','REF1') r`, [pid]))[0]!.r
    const again = (await q<{ r: { duplicate: boolean } }>(`select apply_payment_result($1,'succeeded','REF1') r`, [pid]))[0]!.r
    const late = (await q<{ r: { duplicate: boolean } }>(`select apply_payment_result($1,'failed') r`, [pid]))[0]!.r
    expect([first.duplicate, again.duplicate, late.duplicate]).toEqual([false, true, true])
    const [b] = await q<{ status: string; payment_status: string; amount_paid_minor: string }>(`select status, payment_status, amount_paid_minor from bookings where id=$1`, [bid])
    expect(b).toMatchObject({ status: 'confirmed', payment_status: 'paid' }); expect(Number(b!.amount_paid_minor)).toBe(50000)
    expect((await q(`select 1 from booking_status_history where booking_id=$1 and to_status='confirmed'`, [bid])).length).toBe(1)
    expect((await q(`select 1 from inventory_holds where booking_id=$1 and status='converted'`, [bid])).length).toBe(1)
  })
  it('a deposit leaves the booking partially_paid, not confirmed', async () => {
    const { p } = await booking({ start_date: '2031-11-01', end_date: '2031-11-03' }); (p.accommodation as unknown as Record<string, string>).check_in = '2031-11-01'; (p.accommodation as unknown as Record<string, string>).check_out = '2031-11-03'
    const bid = (await q<{ r: { booking: { id: string } } }>(`select create_booking_with_holds($1::jsonb) r`, [JSON.stringify(p)]))[0]!.r.booking.id
    const [{ id: pid }] = await q<{ id: string }>(`insert into payments (booking_id, provider, method, kind, amount_minor, idempotency_key) values ($1,'sandbox','mpesa','deposit',30000,$2) returning id`, [bid, 'k2-' + bid])
    await q(`select apply_payment_result($1,'succeeded')`, [pid])
    expect((await q<{ status: string }>(`select status from bookings where id=$1`, [bid]))[0]!.status).toBe('partially_paid')
  })
  it('illegal status transitions are rejected', async () => {
    const [b] = await q<{ id: string }>(`select id from bookings where status='expired' limit 1`)
    expect(await reject(db.exec(`update bookings set status='confirmed' where id='${b!.id}'`))).toBeTruthy()
  })
})

describe('row level security', () => {
  it('anonymous users cannot read bookings, payments or profiles but can read published catalogue', async () => {
    await as('anon', null, async () => {
      expect(await reject(q(`select * from bookings`))).toMatch(/permission denied/)
      expect(await reject(q(`select * from payments`))).toMatch(/permission denied/)
      expect(await reject(q(`select * from profiles`))).toMatch(/permission denied/)
      expect((await q(`select 1 from accommodations`)).length).toBeGreaterThan(0)
      expect((await q(`select 1 from accommodations where status <> 'published'`)).length).toBe(0)
    })
  })
  it('a customer sees only their own bookings; staff see all', async () => {
    await db.exec(`update bookings set user_id='${OTHER}' where id = (select id from bookings where user_id='${CUST}' limit 1)`)
    const mine = await as('authenticated', CUST, () => q<{ user_id: string }>(`select user_id from bookings`))
    expect(mine.length).toBeGreaterThan(0); expect(mine.every((r) => r.user_id === CUST)).toBe(true)
    const stranger = await as('authenticated', OTHER, () => q<{ user_id: string }>(`select user_id from bookings`))
    expect(stranger.every((r) => r.user_id === OTHER)).toBe(true)
    const all = await as('authenticated', ADMIN, () => q(`select 1 from bookings`))
    expect(all.length).toBeGreaterThan(mine.length + stranger.length - 1)
  })
  it('the guest access-token hash column is not readable by API roles', async () => {
    await as('authenticated', CUST, async () => { expect(await reject(q(`select access_token_hash from bookings`))).toMatch(/permission denied/) })
  })
  it('customers cannot grant themselves a role (privilege escalation)', async () => {
    await as('authenticated', CUST, async () => {
      expect(await reject(q(`insert into user_roles (user_id, role) values ($1,'super_admin')`, [CUST]))).toMatch(/row-level security|permission denied/)
    })
    expect((await q(`select 1 from user_roles where user_id=$1`, [CUST])).length).toBe(0)
  })
  it('customers cannot alter prices, bookings or call money RPCs', async () => {
    await as('authenticated', CUST, async () => {
      expect(await reject(q(`update bookings set total_minor = 1`))).toMatch(/permission denied/)
      expect((await db.query(`update accommodations set status='draft'`)).affectedRows).toBe(0) // RLS filters every row
      expect(await reject(q(`select apply_payment_result(gen_random_uuid(),'succeeded')`))).toMatch(/permission denied/)
    })
  })
  it('customers cannot change their own email/role fields on profile', async () => {
    await as('authenticated', CUST, async () => { expect(await reject(q(`update profiles set email='x@y.z' where id=$1`, [CUST]))).toMatch(/permission denied/) })
  })
  it('staff without a permission are denied: only super_admin may manage staff', async () => {
    await db.exec(`insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000f1','fin@t.test'); insert into user_roles (user_id, role) values ('00000000-0000-4000-8000-0000000000f1','finance_officer')`)
    await as('authenticated', '00000000-0000-4000-8000-0000000000f1', async () => {
      expect(await reject(q(`insert into user_roles (user_id, role) values ($1,'super_admin')`, [CUST]))).toMatch(/row-level security/)
      expect((await q(`select 1 from payments limit 1`)).length).toBeGreaterThan(0)
    })
  })
})
