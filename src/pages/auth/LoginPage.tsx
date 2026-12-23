import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Feedback'
import { TextField } from '@/components/ui/Field'
import { authService } from '@/services/auth'
import { DEMO_ACCOUNTS } from '@/data/demoOps'
import { isDemoMode, showDemoNotices } from '@/lib/env'
import { loginSchema } from '@/schemas/forms'
import { useSeo } from '@/hooks/useSeo'
import type { z } from 'zod'

type V = z.infer<typeof loginSchema>
const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : null)

export default function LoginPage() {
  useSeo({ title: 'Sign in', noindex: true })
  const nav = useNavigate(), [sp] = useSearchParams(), loc = useLocation()
  const [error, setError] = useState<string | null>(null)
  const f = useForm<V>({ resolver: zodResolver(loginSchema) })
  const go = async (v: V) => {
    setError(null)
    try { await authService.signIn(v.email, v.password); const snap = await authService.getSnapshot(); nav(safeNext(sp.get('next') ?? (loc.state as { from?: string } | null)?.from ?? null) ?? (snap.roles.length ? '/admin' : '/account'), { replace: true }) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not sign in.') }
  }
  return (
    <>
      <h1 className="h1">Welcome back</h1><p className="mt-2 text-muted">Sign in to manage your bookings.</p>
      <form onSubmit={f.handleSubmit(go)} noValidate className="mt-8 grid gap-5" aria-label="Sign in">
        <TextField label="Email" type="email" autoComplete="email" error={f.formState.errors.email?.message} {...f.register('email')} />
        <TextField label="Password" type="password" autoComplete="current-password" error={f.formState.errors.password?.message} {...f.register('password')} />
        {error && <Alert tone="danger">{error}</Alert>}
        <Button type="submit" size="lg" loading={f.formState.isSubmitting}>Sign in</Button>
        <div className="flex justify-between text-sm"><Link className="underline" to="/forgot-password">Forgot password?</Link><Link className="underline" to="/register">Create account</Link></div>
      </form>
      {isDemoMode && showDemoNotices && <div className="mt-10 rounded-lg border border-line p-4 text-sm"><p className="font-medium">Demo accounts <span className="text-muted">(demo mode only · password demo1234)</span></p>
        <ul className="mt-3 grid gap-1">{DEMO_ACCOUNTS.map((a) => <li key={a.id}><button type="button" className="text-left underline" onClick={() => { f.setValue('email', a.email); f.setValue('password', a.password) }}>{a.email}</button></li>)}</ul></div>}
    </>
  )
}
