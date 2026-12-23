import type { Quote } from '@shared/types.ts'
import { money } from '@/lib/format'
import { cn } from '@/lib/cn'

export function QuoteSummary({ quote, compact, className }: { quote: Quote; compact?: boolean; className?: string }) {
  const c = quote.currency
  return (
    <div className={cn('text-sm', className)}>
      <ul className="space-y-2">
        {quote.lines.map((l, i) => (
          <li key={i} className="flex justify-between gap-4"><span className="text-muted">{l.description}{l.quantity > 1 && <span> × {l.quantity}</span>}</span><span className="shrink-0 tabular-nums">{money(l.total_minor, c)}</span></li>))}
      </ul>
      <dl className="mt-4 space-y-2 border-t border-line pt-4">
        {quote.discount_minor > 0 && <div className="flex justify-between text-success"><dt>Promo {quote.promo?.code}</dt><dd className="tabular-nums">−{money(quote.discount_minor, c)}</dd></div>}
        {quote.service_charge_minor > 0 && <div className="flex justify-between"><dt className="text-muted">Service charge</dt><dd className="tabular-nums">{money(quote.service_charge_minor, c)}</dd></div>}
        <div className="flex justify-between"><dt className="text-muted">{quote.tax_inclusive ? 'Includes tax' : 'Taxes'}</dt><dd className="tabular-nums">{money(quote.tax_minor, c)}</dd></div>
        <div className="flex items-baseline justify-between border-t border-line pt-3 font-serif text-2xl"><dt>Total</dt><dd className="tabular-nums">{money(quote.total_minor, c)}</dd></div>
        {!compact && quote.deposit_applied && <div className="flex justify-between text-muted"><dt>Deposit due now</dt><dd className="tabular-nums">{money(quote.deposit_minor, c)}</dd></div>}
      </dl>
    </div>
  )
}
