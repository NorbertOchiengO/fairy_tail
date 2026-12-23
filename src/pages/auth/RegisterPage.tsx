import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Feedback'
import { CheckboxField, TextField } from '@/components/ui/Field'
import { authService } from '@/services/auth'
import { registerSchema } from '@/schemas/forms'
import { useSeo } from '@/hooks/useSeo'
import type { z } from 'zod'

type V = z.infer<typeof registerSchema>
export default function RegisterPage() {
  useSeo({ title: 'Create account', noindex: true })
  const nav = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const f = useForm<V>({ resolver: zodResolver(registerSchema), defaultValues: { terms: undefined as never } })
  const go = async (v: V) => {
    setError(null)
    try { const r = await authService.signUp({ email: v.email, password: v.password, fullName: v.fullName, phone: v.phone || null }); if (r.needsEmailConfirmation) setConfirm(true); else nav('/account', { replace: true }) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not create your account.') }
  }
  if (confirm) return <><h1 className="h1">Check your email</h1><p className="mt-3 text-muted">We sent a confirmation link. Open it to activate your account, then <Link className="underline" to="/login">sign in</Link>.</p></>
  return (
    <>
      <h1 className="h1">Create your account</h1><p className="mt-2 text-muted">Track bookings, save favourites and book faster.</p>
      <form onSubmit={f.handleSubmit(go)} noValidate className="mt-8 grid gap-5" aria-label="Create account">
        <TextField label="Full name" autoComplete="name" error={f.formState.errors.fullName?.message} {...f.register('fullName')} />
        <TextField label="Email" type="email" autoComplete="email" error={f.formState.errors.email?.message} {...f.register('email')} />
        <TextField label="Phone (optional)" type="tel" autoComplete="tel" error={f.formState.errors.phone?.message} {...f.register('phone')} />
        <TextField label="Password" type="password" autoComplete="new-password" hint="8+ characters with a letter and a number" error={f.formState.errors.password?.message} {...f.register('password')} />
        <TextField label="Confirm password" type="password" autoComplete="new-password" error={f.formState.errors.confirm?.message} {...f.register('confirm')} />
        <CheckboxField label={<>I accept the <Link className="underline" to="/policies/terms" target="_blank">terms</Link> and <Link className="underline" to="/policies/privacy" target="_blank">privacy policy</Link>.</>} error={f.formState.errors.terms?.message} {...f.register('terms')} />
        {error && <Alert tone="danger">{error}</Alert>}
        <Button type="submit" size="lg" loading={f.formState.isSubmitting}>Create account</Button>
        <p className="text-sm">Already registered? <Link className="underline" to="/login">Sign in</Link></p>
      </form>
    </>
  )
}
