import { Link } from 'react-router-dom'
import { Star, ShieldCheck } from 'lucide-react'
import { describePolicy } from '@shared/cancellation.ts'
import { useBusiness, useReviews } from '@/hooks/queries'
import { Badge } from '@/components/ui/Feedback'
import type { CancellationPolicy, Review } from '@/types/db'
import { cn } from '@/lib/cn'

export const Breadcrumb = ({ items }: { items: { label: string; to?: string }[] }) => (
  <nav aria-label="Breadcrumb" className="py-5 text-sm text-muted"><ol className="flex flex-wrap items-center gap-2">
    {items.map((i, k) => <li key={i.label} className="flex items-center gap-2">{i.to ? <Link to={i.to} className="hover:text-foreground">{i.label}</Link> : <span aria-current="page" className="text-foreground">{i.label}</span>}{k < items.length - 1 && <span aria-hidden>/</span>}</li>)}</ol></nav>
)
export const DetailBlock = ({ title, children, id, className }: { title: string; children: React.ReactNode; id?: string; className?: string }) => (
  <section id={id} aria-labelledby={`${id ?? title}-h`} className={cn('border-t border-line py-10', className)}><h2 id={`${id ?? title}-h`} className="h3 mb-6">{title}</h2>{children}</section>
)
export const Fact = ({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) => (
  <div className="flex items-center gap-3"><span className="text-accent" aria-hidden>{icon}</span><div><p className="text-[11px] font-semibold uppercase tracking-widest text-muted">{label}</p><p className="text-sm">{value}</p></div></div>
)
export const CheckList = ({ items, cols = 2 }: { items: string[]; cols?: 1 | 2 }) => (
  <ul className={cn('grid gap-x-8 gap-y-3 text-sm', cols === 2 && 'sm:grid-cols-2')}>{items.map((i) => <li key={i} className="flex gap-3"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-champagne" aria-hidden />{i}</li>)}</ul>
)
export function PolicyBlock({ policy }: { policy: CancellationPolicy | null }) {
  if (!policy) return <p className="text-sm text-muted">The cancellation policy is shown before you pay.</p>
  return (
    <div className="flex gap-4"><ShieldCheck className="mt-1 size-5 shrink-0 text-forest" aria-hidden />
      <div><p className="font-medium">{policy.name} policy</p><p className="mt-1 text-sm text-muted">{policy.description}</p>
        <ul className="mt-3 space-y-1 text-sm text-muted">{describePolicy(policy.rules).map((l) => <li key={l}>· {l}</li>)}<li>· Later cancellations are non-refundable.</li></ul></div></div>
  )
}
export function ReviewList({ kind, itemId }: { kind: Review['kind']; itemId: string }) {
  const { data } = useReviews(kind, itemId)
  const { data: biz } = useBusiness()
  if (!data?.length) return <p className="text-sm text-muted">No reviews yet. Guests who complete a booking can leave a review from their account.</p>
  const avg = data.reduce((s, r) => s + r.rating, 0) / data.length
  return (
    <div>
      <p className="mb-5 flex items-center gap-2 font-serif text-2xl"><Star className="size-5 fill-champagne text-champagne" aria-hidden />{avg.toFixed(1)}<span className="font-sans text-sm text-muted">· {data.length} review{data.length > 1 ? 's' : ''}</span></p>
      <ul className="space-y-6">{data.map((r) => (
        <li key={r.id} className="border-l-2 border-champagne pl-5"><div className="flex items-center gap-2 text-sm"><span className="font-medium">{r.author_name}</span><span className="sr-only">{r.rating} out of 5</span><span aria-hidden className="text-champagne">{'★'.repeat(r.rating)}</span></div>
          {r.title && <p className="mt-1 font-serif text-xl">{r.title}</p>}<p className="mt-1 text-sm text-muted">{r.body}</p></li>))}</ul>
    </div>
  )
}
