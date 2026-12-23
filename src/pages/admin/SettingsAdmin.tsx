import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Alert, Skeleton } from '@/components/ui/Feedback'
import { CheckboxField, TextField } from '@/components/ui/Field'
import { useToast } from '@/components/ui'
import { AdminHeader, DataTable } from '@/components/admin/AdminUi'
import { ResourceManager } from '@/components/admin/ResourceManager'
import { Tabs, d, m } from '@/components/admin/helpers'
import { useAuth } from '@/app/AuthProvider'
import { store } from '@/services/store'
import { eq } from '@/services/store/types'
import { useSeo } from '@/hooks/useSeo'
import { DEFAULT_PRICING_SETTINGS } from '@shared/types.ts'
import { isDemoMode } from '@/lib/env'

type Bag = Record<string, unknown>
function useSetting(key: string, fallback: Bag) {
  return useQuery({ queryKey: ['admin', 'setting', key], queryFn: async () => ({ ...fallback, ...((await store.first('business_settings', [eq('key', key)]))?.value ?? {}) } as Bag) })
}
function SettingsForm({ k, title, fallback, fields }: { k: string; title: string; fallback: Bag; fields: { key: string; label: string; type: 'text' | 'number' | 'boolean'; hint?: string }[] }) {
  const { can } = useAuth(), qc = useQueryClient(), { toast } = useToast(), q = useSetting(k, fallback), [v, setV] = useState<Bag>({}), [err, setErr] = useState<string | null>(null)
  useEffect(() => { if (q.data) setV(q.data) }, [q.data])
  const save = useMutation({ mutationFn: async () => { const now = new Date().toISOString(); const ex = await store.first('business_settings', [eq('key', k)]); if (ex) await store.update('business_settings', k, { value: v, updated_at: now }); else await store.insert('business_settings', { key: k, value: v, updated_by: null, updated_at: now }) }, onSuccess: () => { toast(`${title} saved`); setErr(null); void qc.invalidateQueries() }, onError: (e) => setErr(e instanceof Error ? e.message : 'Failed') })
  if (q.isLoading) return <Skeleton className="h-40" />
  const w = can('settings.manage')
  return <form className="grid max-w-2xl gap-5" onSubmit={(e) => { e.preventDefault(); save.mutate() }}><h2 className="font-serif text-2xl">{title}</h2>
    {fields.map((f) => f.type === 'boolean' ? <CheckboxField key={f.key} label={f.label} disabled={!w} checked={Boolean(v[f.key])} onChange={(e) => setV({ ...v, [f.key]: e.target.checked })} /> : <TextField key={f.key} label={f.label} hint={f.hint} disabled={!w} type={f.type} value={String(v[f.key] ?? '')} onChange={(e) => setV({ ...v, [f.key]: f.type === 'number' ? Number(e.target.value) : e.target.value })} />)}
    {err && <Alert tone="danger">{err}</Alert>}{w && <Button type="submit" loading={save.isPending} className="justify-self-start">Save</Button>}</form>
}
function Audit() {
  const q = useQuery({ queryKey: ['admin', 'audit'], queryFn: () => store.list('audit_logs', { order: [{ col: 'created_at', asc: false }], limit: 100 }) })
  return q.isLoading ? <Skeleton className="h-40" /> : <DataTable rows={q.data ?? []} caption="Audit log" empty="No audit entries yet." cols={[{ key: 'd', header: 'When', cell: (r) => new Date(r.created_at).toLocaleString() }, { key: 'a', header: 'Action', cell: (r) => <span className="font-mono">{r.action}</span> }, { key: 'e', header: 'Entity', cell: (r) => `${r.entity} ${r.entity_id ?? ''}` }]} />
}
function Integrations() {
  return <div className="grid max-w-2xl gap-4 text-sm"><h2 className="font-serif text-2xl">Integrations status</h2>
    <Alert tone={isDemoMode ? 'warning' : 'success'}>{isDemoMode ? 'Demo mode — no Supabase project is connected. Data lives in this browser only.' : 'Supabase is configured.'}</Alert>
    <p className="text-muted">Provider secrets (M-Pesa Daraja, card gateway, email/SMS) are never stored here or exposed to the browser. Set them as Supabase Edge Function secrets — see <code>docs/DEPLOYMENT.md</code> and <code>supabase/.env.functions.example</code>. Until configured, payments run through the clearly labelled sandbox adapter and notifications are recorded as “not sent”.</p></div>
}
export default function SettingsAdmin() {
  useSeo({ title: 'Admin · Settings', noindex: true })
  const { can } = useAuth()
  return <div><AdminHeader title="Settings" />
    <Tabs tabs={[
      { id: 'pr', label: 'Pricing & booking', node: <SettingsForm k="pricing" title="Pricing & booking rules" fallback={DEFAULT_PRICING_SETTINGS as unknown as Bag} fields={[{ key: 'currency', label: 'Currency', type: 'text' }, { key: 'taxRatePercent', label: 'Tax rate (%)', type: 'number' }, { key: 'taxInclusive', label: 'Listed prices include tax', type: 'boolean' }, { key: 'serviceChargePercent', label: 'Service charge (%)', type: 'number' }, { key: 'depositPercent', label: 'Deposit (%) — 0 for full payment only', type: 'number' }, { key: 'balanceDueDaysBeforeStart', label: 'Deposit offered only if start is more than N days away', type: 'number' }, { key: 'holdMinutes', label: 'Unpaid hold duration (minutes)', type: 'number' }]} /> },
      { id: 'bu', label: 'Business', node: <SettingsForm k="business" title="Business details" fallback={{ name: 'Fairy Tail', legalName: '', supportEmail: '', timezone: 'Africa/Nairobi', isDemoContent: true }} fields={[{ key: 'name', label: 'Brand name', type: 'text' }, { key: 'legalName', label: 'Legal name', type: 'text' }, { key: 'supportEmail', label: 'Support email', type: 'text' }, { key: 'timezone', label: 'Timezone', type: 'text' }, { key: 'isDemoContent', label: 'Site shows demonstration content (keeps the demo banner on)', type: 'boolean' }]} /> },
      { id: 'pa', label: 'Payments', node: <SettingsForm k="payments" title="Payment options" fallback={{ sandboxEnabled: true, manualPaymentsEnabled: true }} fields={[{ key: 'sandboxEnabled', label: 'Enable sandbox provider (never enable on a live site)', type: 'boolean' }, { key: 'manualPaymentsEnabled', label: 'Allow staff to record manual payments', type: 'boolean' }]} /> },
      { id: 'no', label: 'Notifications', node: <SettingsForm k="notifications" title="Notifications" fallback={{ emailEnabled: false, staffNewBooking: true, arrivalReminderDays: 3 }} fields={[{ key: 'emailEnabled', label: 'Email enabled (requires provider secrets)', type: 'boolean' }, { key: 'staffNewBooking', label: 'Notify staff of new bookings', type: 'boolean' }, { key: 'arrivalReminderDays', label: 'Arrival reminder (days before)', type: 'number' }]} /> },
      { id: 'se', label: 'SEO', node: <SettingsForm k="seo" title="SEO defaults" fallback={{ siteName: 'Fairy Tail', defaultDescription: '' }} fields={[{ key: 'siteName', label: 'Site name', type: 'text' }, { key: 'defaultDescription', label: 'Default description', type: 'text' }]} /> },
      { id: 'ca', label: 'Cancellation policies', node: <ResourceManager table="cancellation_policies" title="Cancellation policies" intro="Each rule: refund_percent applies when cancelling at least hours_before hours before the start." singular="Policy" permission="settings.manage" defaults={{ description: null, rules: [] }} fields={[{ key: 'name', label: 'Name', required: true }, { key: 'description', label: 'Description', nullable: true }, { key: 'rules', label: 'Rules (JSON)', type: 'json', hint: '[{"hours_before":168,"refund_percent":100}]' }]} columns={[{ key: 'n', header: 'Name', cell: (r) => r.name }, { key: 'r', header: 'Rules', cell: (r) => r.rules.map((x) => `${x.refund_percent}% ≥${x.hours_before}h`).join(' · ') }]} /> },
      { id: 'ex', label: 'Extras & add-ons', node: <ResourceManager table="extras" title="Extras" singular="Extra" permission="settings.manage" defaults={{ active: true, pricing_mode: 'per_booking', applies_to: ['accommodation', 'experience', 'package'], description: null }} fields={[{ key: 'name', label: 'Name', required: true }, { key: 'description', label: 'Description', nullable: true }, { key: 'price_minor', label: 'Price', type: 'money' }, { key: 'pricing_mode', label: 'Pricing', type: 'select', options: [{ value: 'per_booking', label: 'Per booking' }, { value: 'per_person', label: 'Per person' }, { value: 'per_night', label: 'Per night' }] }, { key: 'applies_to', label: 'Applies to', type: 'multiselect', options: [{ value: 'accommodation', label: 'Stays' }, { value: 'experience', label: 'Experiences' }, { value: 'package', label: 'Packages' }] }, { key: 'active', label: 'Active', type: 'boolean' }]} columns={[{ key: 'n', header: 'Name', cell: (r) => r.name }, { key: 'p', header: 'Price', align: 'right', cell: (r) => `${m(r.price_minor)} ${r.pricing_mode.replace('_', ' ')}` }, { key: 'a', header: 'Active', cell: (r) => (r.active ? 'Yes' : 'No') }]} /> },
      ...(can('settings.manage') ? [{ id: 'au', label: 'Audit log', node: <Audit /> }, { id: 'in', label: 'Integrations', node: <Integrations /> }] : []),
    ]} /></div>
}
