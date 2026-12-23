import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export const Container = ({ children, className, narrow }: { children: ReactNode; className?: string; narrow?: boolean }) => (
  <div className={cn('mx-auto w-full px-5 sm:px-8 lg:px-12', narrow ? 'max-w-4xl' : 'max-w-[1360px]', className)}>{children}</div>
)
export function SectionHeading({ eyebrow, title, intro, align = 'left', className }: { eyebrow?: string; title: ReactNode; intro?: ReactNode; align?: 'left' | 'center'; className?: string }) {
  return (
    <div className={cn('max-w-3xl', align === 'center' && 'mx-auto text-center', className)}>
      {eyebrow && <p className="eyebrow mb-4">{eyebrow}</p>}
      <h2 className="h2">{title}</h2>
      {intro && <p className={cn('lead mt-5', align === 'center' && 'mx-auto')}>{intro}</p>}
    </div>
  )
}
export const Section = ({ children, className, id, tone }: { children: ReactNode; className?: string; id?: string; tone?: 'sand' | 'midnight' }) => (
  <section id={id} className={cn('py-20 sm:py-28', tone === 'sand' && 'bg-sand', tone === 'midnight' && 'on-midnight', className)}>{children}</section>
)
