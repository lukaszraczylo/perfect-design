import { normalizeCurrency } from '../../typography/FormattedNumber/format'
import { DEFAULT_PRICE_CURRENCY, formatPrice, significantFractionDigits } from '../../typography/Price/format'

const MAX_RATE_DIGITS = 12

function currencyDigits(currency: string | undefined): number {
  const code = normalizeCurrency(currency ?? DEFAULT_PRICE_CURRENCY)
  if (!code) return 2
  return new Intl.NumberFormat('en', { style: 'currency', currency: code }).resolvedOptions().minimumFractionDigits ?? 2
}

/** Fraction digits of a unit rate: the currency's own, more for metered rates. */
export function rateDigits(rate: number, currency?: string): number {
  const min = currencyDigits(currency)
  return significantFractionDigits(rate, min, Math.max(min, MAX_RATE_DIGITS))
}

/** A total; an amount below the currency's smallest unit keeps two significant digits instead of showing zero. */
export function formatTotal(amount: number, currency: string | undefined, locale: string): string {
  const base = currencyDigits(currency)
  if (amount === 0 || Math.abs(amount) >= 10 ** -base) return formatPrice(amount, { currency, locale })
  const max = Math.min(MAX_RATE_DIGITS, Math.ceil(-Math.log10(Math.abs(amount))) + 1)
  return formatPrice(amount, { currency, locale, minimumFractionDigits: base, maximumFractionDigits: max })
}
