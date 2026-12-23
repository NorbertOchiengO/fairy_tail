import type { CancellationRule } from './types.ts'

export interface CancellationOutcome {
  refundPercent: number
  refundMinor: number
  hoursBeforeStart: number
  rule: CancellationRule | null
}

/**
 * Work out how much of the amount paid is refundable if cancelled now.
 * Rules: pick the rule with the largest `hours_before` that is <= hoursBeforeStart.
 * If none qualifies, 0% is refundable.
 */
export function evaluateCancellation(
  rules: CancellationRule[],
  startsAtIso: string,
  paidMinor: number,
  now: Date = new Date(),
): CancellationOutcome {
  const hoursBeforeStart = (new Date(startsAtIso).getTime() - now.getTime()) / 3_600_000
  const eligible = rules
    .filter((r) => hoursBeforeStart >= r.hours_before)
    .sort((a, b) => b.hours_before - a.hours_before)
  const rule = eligible[0] ?? null
  const refundPercent = rule ? rule.refund_percent : 0
  return {
    refundPercent,
    refundMinor: Math.round((paidMinor * refundPercent) / 100),
    hoursBeforeStart,
    rule,
  }
}

export function describePolicy(rules: CancellationRule[]): string[] {
  return [...rules]
    .sort((a, b) => b.hours_before - a.hours_before)
    .map((r) => {
      const days = r.hours_before / 24
      const when = r.hours_before === 0 ? 'Cancelling before the start' : `Cancelling ${days >= 1 ? `${Math.round(days)}+ day(s)` : `${r.hours_before}+ hour(s)`} before`
      return `${when}: ${r.refund_percent}% refund`
    })
}
