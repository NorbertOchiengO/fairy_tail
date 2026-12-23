import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Feedback'
import { TextField } from '@/components/ui/Field'
import { authService } from '@/services/auth'
import { forgotSchema, resetSchema } from '@/schemas/forms'
import { useSeo } from '@/hooks/useSeo'
import type { z } from 'zod'

export default function ForgotPasswordPage() {
  useSeo({ title: 'Reset password', noindex: true })
  const [sp] = useSearchParams()
  return sp.get('mode') === 'reset' ? <Reset /> : <Request />
}
function Request() {
  const [sent, setSent] = useState(false), [error, setError] = useState<string | null>(null)
  const f = useForm<z.infer<typeof forgotSchema>>({ resolver: zodResolver(forgotSchema) })
  const go = async (v: z.infer<typeof forgotSchema>) => { setError(null); try { await authService.sendPasswordReset(v.email); setSent(true) } catch (e) { setError(e instanceof Error ? e.message : 'Could not send reset email.') } }
  if (sent) return <><h1 className="h1">Check your email</h1><p className="mt-3 text-muted">If an account exists for that address, a reset link is on its way (only when an email provider is configured).</p><Link className="mt-6 inline-block underline" to="/login">Back to sign in</Link></>
  return (
    <>
      <h1 className="h1">Reset your password</h1><p className="mt-2 text-muted">Enter your email and we’ll send a reset link.</p>
      <form onSubmit={f.handleSubmit(go)} noValidate className="mt-8 grid gap-5" aria-label="Request password reset">
        <TextField label="Email" type="email" autoComplete="email" error={f.formState.errors.email?.message} {...f.register('email')} />
        {error && <Alert tone="danger">{error}</Alert>}
        <Button type="submit" size="lg" loading={f.formState.isSubmitting}>Send reset link</Button><Link className="text-sm underline" to="/login">Back to sign in</Link>
      </form>
    </>
  )
}
function Reset() {
  const nav = useNavigate(), [error, setError] = useState<string | null>(null)
  const f = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema) })
  const go = async (v: z.infer<typeof resetSchema>) => { setError(null); try { await authService.updatePassword(v.password); nav('/account', { replace: true }) } catch (e) { setError(e instanceof Error ? e.message : 'Could not update password.') } }
  return (
    <>
      <h1 className="h1">Choose a new password</h1>
      <form onSubmit={f.handleSubmit(go)} noValidate className="mt-8 grid gap-5" aria-label="Set new password">
        <TextField label="New password" type="password" autoComplete="new-password" error={f.formState.errors.password?.message} {...f.register('password')} />
        <TextField label="Confirm password" type="password" autoComplete="new-password" error={f.formState.errors.confirm?.message} {...f.register('confirm')} />
        {error && <Alert tone="danger">{error}</Alert>}<Button type="submit" size="lg" loading={f.formState.isSubmitting}>Update password</Button>
      </form>
    </>
  )
}
