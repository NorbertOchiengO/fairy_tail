import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/Feedback'
import { cn } from '@/lib/cn'

export const AdminHeader = ({ title, intro, actions }: { title: string; intro?: string; actions?: ReactNode }) => (
  <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><h1 className="font-serif text-4xl">{title}</h1>{intro && <p className="mt-1 text-sm text-muted">{intro}</p>}</div>{actions && <div className="flex flex-wrap gap-2">{actions}</div>}</div>
)
export const StatCard = ({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: string; tone?: 'danger' }) => (
  <div className="rounded-xl border border-line bg-background p-5"><p className="text-sm text-muted">{label}</p><p className={cn('mt-2 font-serif text-[clamp(1.5rem,2.2vw,1.875rem)] tabular-nums break-words', tone === 'danger' && 'text-danger')}>{value}</p>{hint && <p className="mt-1 text-xs text-muted">{hint}</p>}</div>
)
const tone = (s: string): 'success' | 'warning' | 'danger' | 'neutral' => (['confirmed', 'completed', 'paid', 'succeeded', 'published', 'active', 'open', 'refunded', 'won'].includes(s) ? 'success' : ['pending', 'awaiting_payment', 'partially_paid', 'draft', 'requested', 'new', 'refund_pending', 'processing', 'approved'].includes(s) ? 'warning' : ['cancelled', 'expired', 'failed', 'rejected', 'lost', 'no_show'].includes(s) ? 'danger' : 'neutral')
export const StatusBadge = ({ status }: { status: string }) => <Badge tone={tone(status)}>{status.replace(/_/g, ' ')}</Badge>

export interface Col<T> { key: string; header: string; cell: (r: T) => ReactNode; align?: 'right'; className?: string }
export function DataTable<T extends { id?: string }>({ rows, cols, caption, empty = 'Nothing here yet.', onRow }: { rows: T[]; cols: Col<T>[]; caption: string; empty?: string; onRow?: (r: T) => void }) {
  if (!rows.length) return <p className="rounded-lg border border-dashed border-line p-10 text-center text-sm text-muted">{empty}</p>
  return (
    <div className="overflow-x-auto rounded-lg border border-line"><table className="w-full min-w-[640px] text-left text-sm"><caption className="sr-only">{caption}</caption>
      <thead className="bg-foreground/5 text-muted"><tr>{cols.map((c) => <th key={c.key} scope="col" className={cn('px-4 py-3 font-medium', c.align === 'right' && 'text-right')}>{c.header}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={r.id ?? i} className={cn('border-t border-line', onRow && 'cursor-pointer hover:bg-foreground/5')} onClick={onRow ? () => onRow(r) : undefined}>{cols.map((c) => <td key={c.key} className={cn('px-4 py-3', c.align === 'right' && 'text-right tabular-nums', c.className)}>{c.cell(r)}</td>)}</tr>)}</tbody></table></div>
  )
}
/** Tiny dependency-free SVG bar chart. Values are DB-derived; labels are shown under bars and in <title>. */
export function BarChart({ data, format = String, height = 160, label }: { data: { label: string; value: number }[]; format?: (n: number) => string; height?: number; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.value)); const w = 100 / Math.max(1, data.length)
  return (
    <figure><svg role="img" aria-label={label} viewBox={`0 0 100 ${height / 4 + 8}`} preserveAspectRatio="none" className="w-full" style={{ height }}>
      {data.map((d, i) => { const h = (d.value / max) * (height / 4); return <rect key={i} x={i * w + w * 0.15} y={height / 4 - h} width={w * 0.7} height={Math.max(h, d.value > 0 ? 0.5 : 0)} fill="var(--accent-fill)" rx="0.6"><title>{`${d.label}: ${format(d.value)}`}</title></rect> })}</svg>
      <div className="mt-1 flex text-[10px] text-muted">{data.map((d, i) => <span key={i} className="flex-1 truncate text-center">{d.label}</span>)}</div>
      <figcaption className="sr-only">{data.map((d) => `${d.label}: ${format(d.value)}`).join('; ')}</figcaption></figure>
  )
}
