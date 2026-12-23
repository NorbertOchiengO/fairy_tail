import type { ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Info, Loader2, SearchX } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from './Button'

export const Spinner = ({ label = 'Loading' }: { label?: string }) => (
  <span role="status" className="inline-flex items-center gap-2 text-muted"><Loader2 className="size-5 animate-spin" aria-hidden /><span className="sr-only">{label}</span></span>
)
export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn('skeleton rounded-lg', className)} />
export function PageLoader({ label = 'Loading' }: { label?: string }) {
  return <div className="flex min-h-[40vh] items-center justify-center"><Spinner label={label} /></div>
}
export function EmptyState({ title, body, action, icon }: { title: string; body?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line px-6 py-14 text-center">
      <div className="text-muted">{icon ?? <SearchX className="size-8" aria-hidden />}</div>
      <h3 className="font-serif text-2xl">{title}</h3>
      {body && <p className="max-w-md text-sm text-muted">{body}</p>}
      {action}
    </div>
  )
}
export function ErrorState({ error, onRetry, title = 'Something went wrong' }: { error?: unknown; onRetry?: () => void; title?: string }) {
  const msg = error instanceof Error ? error.message : 'Please try again in a moment.'
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-danger/40 bg-danger/5 px-6 py-12 text-center">
      <AlertTriangle className="size-8 text-danger" aria-hidden />
      <h3 className="font-serif text-2xl">{title}</h3>
      <p className="max-w-md text-sm text-muted">{msg}</p>
      {onRetry && <Button variant="outline" size="sm" onClick={onRetry}>Try again</Button>}
    </div>
  )
}
const tones = { info: 'border-forest/40 bg-forest/10', success: 'border-success/40 bg-success/10', warning: 'border-warning/50 bg-warning/10', danger: 'border-danger/40 bg-danger/10' }
export function Alert({ tone = 'info', children, className }: { tone?: keyof typeof tones; children: ReactNode; className?: string }) {
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'info' ? Info : AlertTriangle
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-lg border px-4 py-3 text-sm', tones[tone], className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden /><div className="min-w-0">{children}</div>
    </div>
  )
}
const badgeTones = { neutral: 'bg-foreground/8 text-foreground', success: 'bg-success/15 text-success', warning: 'bg-warning/15 text-warning', danger: 'bg-danger/15 text-danger', info: 'bg-forest/15 text-forest-ink', accent: 'bg-champagne/25 text-accent' }
export function Badge({ tone = 'neutral', children, className }: { tone?: keyof typeof badgeTones; children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold', badgeTones[tone], className)}>{children}</span>
}
