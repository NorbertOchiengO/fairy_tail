import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Feedback'
import { CheckboxField, TextField } from '@/components/ui/Field'
import { useAuth } from '@/app/AuthProvider'
import { authService } from '@/services/auth'
import { profileSchema } from '@/schemas/forms'
import { useSeo } from '@/hooks/useSeo'
import type { z } from 'zod'

type V = z.infer<typeof profileSchema>
export default function ProfilePage() {
  useSeo({ title: 'Profile', noindex: true })
  const { profile, user, refresh } = useAuth()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const f = useForm<V>({ resolver: zodResolver(profileSchema), values: { full_name: profile?.full_name ?? '', phone: profile?.phone ?? '', country: profile?.country ?? '', marketing_opt_in: profile?.marketing_opt_in ?? false } })
  const save = async (v: V) => { setMsg(null); try { await authService.updateProfile({ full_name: v.full_name, phone: v.phone || null, country: v.country || null, marketing_opt_in: v.marketing_opt_in }); await refresh(); setMsg({ ok: true, text: 'Profile saved.' }) } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : 'Could not save.' }) } }
  return (
    <div className="max-w-lg"><h1 className="h1">Profile</h1><p className="mt-2 text-sm text-muted">{user?.email}</p>
      <form onSubmit={f.handleSubmit(save)} noValidate className="mt-8 grid gap-5" aria-label="Profile">
        <TextField label="Full name" error={f.formState.errors.full_name?.message} {...f.register('full_name')} />
        <TextField label="Phone" type="tel" error={f.formState.errors.phone?.message} {...f.register('phone')} />
        <TextField label="Country" error={f.formState.errors.country?.message} {...f.register('country')} />
        <CheckboxField label="Send me offers and news" {...f.register('marketing_opt_in')} />
        {msg && <Alert tone={msg.ok ? 'success' : 'danger'}>{msg.text}</Alert>}
        <Button type="submit" loading={f.formState.isSubmitting} className="justify-self-start">Save changes</Button></form></div>
  )
}
