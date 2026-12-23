// Money helpers. Amounts are integers in minor units (cents).

export function roundMinor(n: number): number {
  return Math.round(n)
}

export function percentOf(amountMinor: number, percent: number): number {
  return Math.round((amountMinor * percent) / 100)
}

export function toMinor(major: number): number {
  return Math.round(major * 100)
}

export function toMajor(minor: number): number {
  return minor / 100
}

/** Extract the tax portion from a tax-inclusive amount. */
export function taxFromInclusive(inclusiveMinor: number, taxPercent: number): number {
  return Math.round(inclusiveMinor - inclusiveMinor / (1 + taxPercent / 100))
}

export function formatMoney(minor: number, currency = 'KES', locale = 'en-KE'): string {
  const major = minor / 100
  const hasFraction = Math.abs(minor % 100) !== 0
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(major)
}
