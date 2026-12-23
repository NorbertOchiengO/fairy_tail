import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

interface Shared { label: string; error?: string; hint?: string; className?: string; hideLabel?: boolean }
const control = 'w-full rounded-lg border bg-surface px-4 text-foreground placeholder:text-muted/70 transition-colors focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-champagne/60 disabled:opacity-60'
const ctl = (err?: string) => cn(control, err ? 'border-danger' : 'border-line hover:border-foreground/30')

function Wrap({ id, label, error, hint, className, hideLabel, children }: Shared & { id: string; children: ReactNode }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className={cn('text-sm font-medium text-foreground', hideLabel && 'sr-only')}>{label}</label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p>}
      {error && <p id={`${id}-err`} role="alert" className="text-xs font-medium text-danger">{error}</p>}
    </div>
  )
}
const aria = (id: string, error?: string, hint?: string) => ({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? `${id}-err` : hint ? `${id}-hint` : undefined })

export const TextField = forwardRef<HTMLInputElement, Shared & InputHTMLAttributes<HTMLInputElement>>(function TextField({ label, error, hint, className, hideLabel, ...rest }, ref) {
  const id = useId()
  return <Wrap id={id} {...{ label, error, hint, className, hideLabel }}><input ref={ref} className={cn(ctl(error), 'h-12')} {...aria(id, error, hint)} {...rest} /></Wrap>
})
export const TextArea = forwardRef<HTMLTextAreaElement, Shared & TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextArea({ label, error, hint, className, hideLabel, ...rest }, ref) {
  const id = useId()
  return <Wrap id={id} {...{ label, error, hint, className, hideLabel }}><textarea ref={ref} rows={4} className={cn(ctl(error), 'py-3')} {...aria(id, error, hint)} {...rest} /></Wrap>
})
export const SelectField = forwardRef<HTMLSelectElement, Shared & SelectHTMLAttributes<HTMLSelectElement>>(function SelectField({ label, error, hint, className, hideLabel, children, ...rest }, ref) {
  const id = useId()
  return <Wrap id={id} {...{ label, error, hint, className, hideLabel }}><select ref={ref} className={cn(ctl(error), 'h-12 appearance-none bg-[right_1rem_center] pr-10')} {...aria(id, error, hint)} {...rest}>{children}</select></Wrap>
})
export const CheckboxField = forwardRef<HTMLInputElement, { label: ReactNode; error?: string; className?: string } & InputHTMLAttributes<HTMLInputElement>>(function CheckboxField({ label, error, className, ...rest }, ref) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-sm text-foreground">
        <input ref={ref} id={id} type="checkbox" className="mt-0.5 size-5 shrink-0 rounded border-line accent-[var(--accent-fill)]" aria-invalid={error ? true : undefined} {...rest} />
        <span>{label}</span>
      </label>
      {error && <p role="alert" className="mt-1 text-xs font-medium text-danger">{error}</p>}
    </div>
  )
})
