import type { ReactNode } from 'react'
import { Container } from './Layout'
import { cn } from '@/lib/cn'
export function PageHeader({ eyebrow, title, intro, children, className }: { eyebrow?: string; title: ReactNode; intro?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <header className={cn('bg-sand pb-14 pt-16 sm:pb-20 sm:pt-24', className)}>
      <Container><div className="max-w-3xl">{eyebrow && <p className="eyebrow mb-4">{eyebrow}</p>}<h1 className="h1">{title}</h1>{intro && <p className="lead mt-6">{intro}</p>}</div>{children}</Container>
    </header>
  )
}
