import { cn } from '@/lib/cn'
const STEPS = ['Details', 'Review', 'Payment']
/** Visible booking progress. `step` is 1-based. */
export function StepIndicator({ step }: { step: 1 | 2 | 3 }) {
  return (
    <nav aria-label="Booking progress" className="mb-6">
      <ol className="flex items-center gap-2 text-sm">
        {STEPS.map((label, i) => {
          const n = i + 1
          return (
            <li key={label} aria-current={n === step ? 'step' : undefined} className={cn('flex items-center gap-2', n === step ? 'font-medium text-foreground' : 'text-muted')}>
              <span className={cn('grid size-7 place-items-center rounded-full border text-xs', n < step ? 'border-champagne bg-champagne text-midnight' : n === step ? 'border-foreground bg-foreground text-background' : 'border-line')}>{n < step ? '✓' : n}</span>
              <span className={cn(n !== step && 'hidden sm:inline')}>{label}<span className="sr-only">{n < step ? ' (done)' : n === step ? ' (current step)' : ''}</span></span>
              {n < 3 && <span aria-hidden className="mx-1 h-px w-6 bg-line sm:w-10" />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
