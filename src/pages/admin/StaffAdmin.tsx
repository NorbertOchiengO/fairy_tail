import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Alert, Skeleton } from '@/components/ui/Feedback'
import { CheckboxField, TextField } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui'
import { AdminHeader, DataTable } from '@/components/admin/AdminUi'
import { useAuth } from '@/app/AuthProvider'
import { api } from '@/services/api'
import { store } from '@/services/store'
import { useSeo } from '@/hooks/useSeo'
import { ROLE_LABEL, ROLE_PERMISSIONS } from '@shared/permissions.ts'
import type { AppRole } from '@shared/types.ts'

const ROLES = Object.keys(ROLE_LABEL) as AppRole[]
interface S { id: string; email: string; name: string; roles: AppRole[] }
export default function StaffAdmin() {
  useSeo({ title: 'Admin · Staff', noindex: true })
  const { can, user, refresh } = useAuth(), qc = useQueryClient(), { toast } = useToast()
  const [edit, setEdit] = useState<S | 'new' | null>(null), [roles, setRoles] = useState<AppRole[]>([]), [email, setEmail] = useState(''), [name, setName] = useState(''), [err, setErr] = useState<string | null>(null)
  const q = useQuery({ queryKey: ['admin', 'staff'], queryFn: async () => {
    const [profiles, ur] = await Promise.all([store.list('profiles'), store.list('user_roles')])
    return profiles.filter((p) => ur.some((r) => r.user_id === p.id)).map((p): S => ({ id: p.id, email: p.email, name: p.full_name ?? p.email, roles: ur.filter((r) => r.user_id === p.id).map((r) => r.role) }))
  } })
  const done = (m: string) => () => { toast(m); setEdit(null); setErr(null); void qc.invalidateQueries(); void refresh() }
  const fail = (e: unknown) => setErr(e instanceof Error ? e.message : 'Failed')
  const save = useMutation({ mutationFn: async () => (edit === 'new' ? api.admin.inviteStaff({ email, fullName: name, roles }) : api.admin.setStaffRoles((edit as S).id, roles)), onSuccess: done('Staff updated'), onError: fail })
  const write = can('staff.manage')
  return (
    <div><AdminHeader title="Staff & roles" intro="Roles are stored server-side and enforced by database policies; this screen only edits them. Every change is audited." actions={write && <Button onClick={() => { setEdit('new'); setRoles([]); setEmail(''); setName(''); setErr(null) }}>Add staff</Button>} />
      {q.isLoading ? <Skeleton className="h-48" /> : <DataTable<S> rows={q.data ?? []} caption="Staff" onRow={write ? (s) => { setEdit(s); setRoles(s.roles); setErr(null) } : undefined} cols={[{ key: 'n', header: 'Name', cell: (s) => <><span className="font-medium">{s.name}</span><br /><span className="text-xs text-muted">{s.email}</span></> }, { key: 'r', header: 'Roles', cell: (s) => s.roles.map((r) => ROLE_LABEL[r]).join(', ') }]} />}
      <section className="mt-12"><h2 className="mb-3 font-serif text-2xl">What each role can do</h2><div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Role permissions</caption><thead className="text-muted"><tr><th className="py-2 pr-4">Role</th><th>Permissions</th></tr></thead><tbody>{ROLES.map((r) => <tr key={r} className="border-t border-line"><td className="py-2 pr-4 font-medium">{ROLE_LABEL[r]}</td><td className="py-2 text-muted">{ROLE_PERMISSIONS[r].join(', ')}</td></tr>)}</tbody></table></div></section>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'Add staff member' : 'Edit roles'}>
        <div className="grid gap-4">{edit === 'new' ? <><TextField label="Full name" value={name} onChange={(e) => setName(e.target.value)} /><TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /><Alert tone="info">Invitations are only delivered when an email provider is configured. Otherwise ask the person to register, then assign roles here.</Alert></> : <p className="font-medium">{(edit as S | null)?.name}</p>}
          <fieldset><legend className="mb-2 text-sm font-medium">Roles</legend><div className="grid gap-2">{ROLES.map((r) => <CheckboxField key={r} label={ROLE_LABEL[r]} checked={roles.includes(r)} onChange={(e) => setRoles(e.target.checked ? [...roles, r] : roles.filter((x) => x !== r))} />)}</div></fieldset>
          {edit !== 'new' && (edit as S | null)?.id === user?.id && <Alert tone="warning">You are editing your own roles. Removing Super Administrator can lock you out.</Alert>}
          {err && <Alert tone="danger">{err}</Alert>}
          <div className="flex gap-3"><Button loading={save.isPending} disabled={edit === 'new' && (!email || !name)} onClick={() => save.mutate()}>Save</Button><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button></div></div></Modal>
    </div>
  )
}
