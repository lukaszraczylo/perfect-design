import { currencyFractionDigits, DEFAULT_PRICE_CURRENCY, formatPrice, significantFractionDigits } from '../../typography/Price/format'

const MAX_RATE_DIGITS = 12

/** Fraction digits of a unit rate: the currency's own, more for metered rates. */
export function rateDigits(rate: number, currency?: string): number {
  const min = currencyFractionDigits(currency ?? DEFAULT_PRICE_CURRENCY)
  return significantFractionDigits(rate, min, Math.max(min, MAX_RATE_DIGITS))
}

const digits = (n: number | undefined) => (typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= MAX_RATE_DIGITS ? n : undefined)

/** `Price` fraction digit props for a unit rate: automatic unless a valid minimum or maximum is given; the maximum wins. */
export function rateDigitRange(rate: number, currency: string | undefined, minimum?: number, maximum?: number) {
  const auto = rateDigits(rate, currency)
  const min = digits(minimum)
  const max = digits(maximum) ?? Math.max(auto, min ?? 0)
  return { minimumFractionDigits: Math.min(min ?? auto, max), maximumFractionDigits: max }
}

/** A total; an amount below the currency's smallest unit keeps two significant digits instead of showing zero. */
export function formatTotal(amount: number, currency: string | undefined, locale: string): string {
  const base = currencyFractionDigits(currency ?? DEFAULT_PRICE_CURRENCY)
  if (amount === 0 || Math.abs(amount) >= 10 ** -base) return formatPrice(amount, { currency, locale })
  const max = Math.min(MAX_RATE_DIGITS, Math.ceil(-Math.log10(Math.abs(amount))) + 1)
  return formatPrice(amount, { currency, locale, minimumFractionDigits: base, maximumFractionDigits: max })
}
