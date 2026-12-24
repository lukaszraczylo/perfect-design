/** Turns a number into field text and back, for a locale and `Intl.NumberFormat` options. */
export interface NumberCodec {
  format: (value: number) => string
  parse: (text: string) => number | null
  /** The displayed text can hide digits of the value, so unchanged text must not be read back. */
  lossy: boolean
  /** Decimals a typed value is rounded to, from the format options. */
  decimals?: number
}

const PLAIN = /^[+-]?(\d+\.?\d*|\.\d+)$/

function toNumber(text: string): number | null {
  if (!PLAIN.test(text)) return null
  const n = Number(text)
  return Number.isFinite(n) ? n : null
}

/** `n,ddd` is a thousands separator in English and a decimal in German: without a locale it is refused. */
const AMBIGUOUS = /^[+-]?[1-9]\d*,\d{3}$/

function plainCodec(precision: number | undefined): NumberCodec {
  return {
    lossy: false,
    format: (v) => (precision !== undefined ? v.toFixed(precision) : String(v)),
    parse: (text) => {
      const t = text.trim().replace(/\s+/g, '')
      if (AMBIGUOUS.test(t)) return null
      return toNumber(/^[+-]?\d*,\d+$/.test(t) ? t.replace(',', '.') : t)
    },
  }
}

const AFFIXES = new Set<Intl.NumberFormatPartTypes>(['currency', 'unit', 'percentSign', 'literal', 'compact'])
const SAMPLES = [0, 1, 2, 3, 5, 11, 100, 1.5, -1, -2.5, 1000000]
const MARKS = /[\s\u061c\u200e\u200f\u2066-\u2069]/g
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function formatter(locale: string, options: Intl.NumberFormatOptions): Intl.NumberFormat | null {
  try {
    return new Intl.NumberFormat(locale, options)
  } catch {
    return null
  }
}

export function createNumberCodec(locale: string | undefined, options: Intl.NumberFormatOptions | undefined, precision: number | undefined): NumberCodec {
  if (locale === undefined && options === undefined) return plainCodec(precision)
  const tag = locale ?? 'en-US'
  const percent = options?.style === 'percent'
  const digitsShown = precision === undefined ? undefined : Math.min(20, Math.max(0, precision - (percent ? 2 : 0)))
  const fixed: Intl.NumberFormatOptions = digitsShown === undefined ? {} : { minimumFractionDigits: digitsShown, maximumFractionDigits: digitsShown }
  const wanted = options ? { ...options, ...fixed, notation: 'standard' as const } : { maximumFractionDigits: 20, ...fixed }
  const nf = formatter(tag, wanted) ?? formatter(tag, fixed) ?? formatter('en-US', fixed)!
  const resolved = nf.resolvedOptions()
  const numberingSystem = resolved.numberingSystem

  const probe = new Intl.NumberFormat(tag, { numberingSystem, useGrouping: true }).formatToParts(-1234567.8)
  const group = (probe.find((p) => p.type === 'group')?.value ?? '').replace(MARKS, '')
  const decimal = probe.find((p) => p.type === 'decimal')?.value ?? '.'
  const minus = (probe.find((p) => p.type === 'minusSign')?.value ?? '-').replace(MARKS, '')
  const digit = new Intl.NumberFormat(tag, { numberingSystem, useGrouping: false })
  const digits = Array.from({ length: 10 }, (_, d) => digit.format(d))

  const affixes = new Set<string>()
  for (const sample of SAMPLES) {
    for (const part of nf.formatToParts(sample)) {
      const text = part.value.replace(MARKS, '')
      if (text && AFFIXES.has(part.type)) affixes.add(text)
    }
  }
  const ordered = [...affixes].sort((a, b) => b.length - a.length)

  // Western and Indian grouping: a short head, then blocks of two or three, the last one of three.
  const grouped = group ? new RegExp(`^\\d{1,3}(${escape(group)}\\d{2,3})*${escape(group)}\\d{3}$`) : null

  function parse(text: string): number | null {
    let t = text.replace(MARKS, '')
    digits.forEach((d, i) => (t = t.split(d).join(String(i))))
    const negative = options?.currencySign === 'accounting' && t.includes('(') && t.includes(')')
    for (const affix of ordered) t = t.split(affix).join('')
    t = t.split(minus).join('-').replace(/[\u2212\u2012\u2013\ufe63\uff0d]/g, '-')
    if (group === '’' || group === "'") t = t.replace(/['’]/g, group)
    const sign = /^[+-]/.exec(t)?.[0] ?? ''
    const parts = t.slice(sign.length).split(decimal)
    if (parts.length > 2) return null
    let [whole = '', fraction] = parts
    if (group && whole.includes(group)) {
      if (!grouped!.test(whole)) return null
      whole = whole.split(group).join('')
    }
    if (!/^\d*$/.test(whole) || (fraction !== undefined && !/^\d*$/.test(fraction))) return null
    const n = toNumber(`${sign}${whole}${fraction === undefined ? '' : `.${fraction}`}`)
    if (n === null) return null
    const signed = negative ? -Math.abs(n) : n
    return percent ? Number(`${signed}e-2`) : signed
  }

  const max = resolved.maximumFractionDigits
  return {
    lossy: true,
    decimals: options && precision === undefined && max !== undefined ? max + (percent ? 2 : 0) : undefined,
    format: (v) => nf.format(v),
    parse,
  }
}
