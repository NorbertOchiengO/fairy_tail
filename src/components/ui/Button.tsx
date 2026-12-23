import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/cn'

type Variant = 'primary' | 'dark' | 'outline' | 'ghost' | 'light' | 'danger'
type Size = 'sm' | 'md' | 'lg'

const base = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium tracking-wide transition-colors duration-300 disabled:pointer-events-none disabled:opacity-50 select-none'
const variants: Record<Variant, string> = {
  primary: 'bg-champagne text-midnight hover:bg-[#c99d66]',
  dark: 'bg-midnight text-ivory-soft hover:bg-midnight-soft dark:bg-ivory dark:text-midnight dark:hover:bg-ivory-soft',
  outline: 'border border-foreground/30 text-foreground hover:border-foreground hover:bg-foreground/5',
  ghost: 'text-foreground hover:bg-foreground/8',
  light: 'bg-ivory-soft text-midnight hover:bg-white',
  danger: 'bg-danger text-white hover:opacity-90',
}
const sizes: Record<Size, string> = { sm: 'h-9 px-4 text-sm', md: 'h-11 px-6 text-sm', lg: 'h-13 px-8 text-base min-h-[52px]' }
export const btn = (v: Variant = 'primary', s: Size = 'md', extra?: string) => cn(base, variants[v], sizes[s], extra)

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: Variant; size?: Size; loading?: boolean; icon?: ReactNode }
export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button({ variant, size, loading, icon, className, children, disabled, type = 'button', ...rest }, ref) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={btn(variant, size, className)} {...rest}>
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  )
})

interface LinkBtnProps extends LinkProps { variant?: Variant; size?: Size; icon?: ReactNode }
export function LinkButton({ variant, size, icon, className, children, ...rest }: LinkBtnProps) {
  return <Link className={btn(variant, size, className)} {...rest}>{icon}{children}</Link>
}
