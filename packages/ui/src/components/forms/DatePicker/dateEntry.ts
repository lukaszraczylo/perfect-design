import { createDate, safeDateTimeFormat } from '../Calendar/dateMath'

export type DatePart = 'year' | 'month' | 'day'

export interface DateEntryFormat {
  /** Order of the parts in the locale. */
  order: DatePart[]
  separator: string
  format: (date: Date) => string
  /** A date typed in the locale order or as `YYYY-MM-DD`; null for anything else. The year needs four digits. */
  parse: (text: string) => Date | null
}

const MARKS = /[\u061c\u200e\u200f\u2066-\u2069]/g
// Arabic-Indic and extended Arabic-Indic digits to ASCII; NFKC does the full-width ones.
const ascii = (text: string) => text.normalize('NFKC').replace(MARKS, '').replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (c) => String(c.charCodeAt(0) & 0xf))

export function dateEntryFormat(locale: string | undefined): DateEntryFormat {
  const parts = safeDateTimeFormat(locale, { year: 'numeric', month: '2-digit', day: '2-digit', calendar: 'gregory', numberingSystem: 'latn' } as Intl.DateTimeFormatOptions).formatToParts(createDate(2006, 10, 22))
  const found = parts.map((p) => p.type).filter((t): t is DatePart => t === 'year' || t === 'month' || t === 'day')
  const order: DatePart[] = found.length === 3 ? found : ['year', 'month', 'day']
  const separator = (parts.find((p) => p.type === 'literal')?.value ?? '-').replace(MARKS, '') || '-'

  const format = (d: Date) => order.map((p) => (p === 'year' ? String(d.getFullYear()).padStart(4, '0') : String(p === 'month' ? d.getMonth() + 1 : d.getDate()).padStart(2, '0'))).join(separator)

  function parse(text: string): Date | null {
    const clean = ascii(text).trim()
    if (/[^\d\s./,\-年月日년월일]/.test(clean)) return null
    let groups: string[] = clean.match(/\d+/g) ?? []
    if (groups.length === 1 && groups[0].length === 8) {
      let at = 0
      groups = order.map((p) => groups[0].slice(at, (at += p === 'year' ? 4 : 2)))
    }
    if (groups.length !== 3) return null
    const read: DatePart[] = groups[0].length === 4 ? ['year', 'month', 'day'] : order
    const of = (p: DatePart) => groups[read.indexOf(p)]
    if (of('year').length !== 4 || of('month').length > 2 || of('day').length > 2) return null
    const [year, month, day] = [Number(of('year')), Number(of('month')), Number(of('day'))]
    if (year < 1000) return null
    const d = createDate(year, month - 1, day)
    return d.getMonth() === month - 1 && d.getDate() === day ? d : null
  }

  return { order, separator, format, parse }
}
