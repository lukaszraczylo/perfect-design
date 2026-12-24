/**
 * Time on a chart axis: parsing, round ticks in a time zone and date text. Pure: no Vue, no DOM, no date library, so the
 * output is the same on the server and in the browser.
 */
import { MAX_INSTANT, MIN_INSTANT, wallParts, zonedToInstant } from '../../forms/TimeRangePicker/timeRange'
import { edgeAnchor, estimateTextWidth, fitText } from './chartKit'

/** A moment: Date, epoch milliseconds or an ISO 8601 string. */
export type ChartTime = string | number | Date
export type ChartTimeUnit = 'millisecond' | 'second' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year'
export type TimePrecision = 'day' | 'minute' | 'second' | 'millisecond'

export interface TimeTick {
  t: number
  x: number
  anchor: 'start' | 'middle' | 'end'
  text: string
}

export interface TimeTickOptions {
  min: number
  max: number
  zone: string
  locale: string
  /** Pixel of an instant inside the viewBox. */
  position: (t: number) => number
  viewWidth: number
  plotWidth: number
  fontPx?: number
  /** Replaces the built-in tick text. */
  format?: (t: number, unit: ChartTimeUnit) => string
}

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const MONTH = 30.44 * DAY
const YEAR = 365.25 * DAY
/** 1970-01-05 was a Monday: week ticks count from it. */
const MONDAY = 4
const GAP = 8
/** Room one tick is assumed to need when the first step is picked. */
const TICK_ROOM = 64
const MAX_TICKS = 10
/** Steps that would generate more ticks than this are skipped unbuilt. */
const MAX_BUILT = 200
/** No offset change is shorter than this. */
const OFFSET_SAMPLE = 6 * HOUR

const valid = (t: number): number | null => (Number.isFinite(t) && t >= MIN_INSTANT && t <= MAX_INSTANT ? t : null)

const ISO = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d)(?:\.(\d+))?)?(Z|[+-]\d\d(?::?\d\d)?)?)?$/i

/** Epoch ms, or `null`. A date without time, and a time without offset, are wall-clock time in `zone`. */
export function parseTime(value: unknown, zone: string): number | null {
  if (value instanceof Date) return valid(value.getTime())
  if (typeof value === 'number') return valid(value)
  if (typeof value !== 'string') return null
  const m = ISO.exec(value.trim())
  if (!m) return null
  const [year, month, day, hour, minute, second] = [1, 2, 3, 4, 5, 6].map((i) => Number(m[i] ?? 0)) as [number, number, number, number, number, number]
  const ms = Number((m[7] ?? '').padEnd(3, '0').slice(0, 3))
  if (month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate() || hour > 23 || minute > 59 || second > 59) return null
  const offset = m[8]
  if (offset === undefined) return valid(zonedToInstant(year, month, day, hour, minute, zone) + second * SECOND + ms)
  let shift = 0
  if (offset.toUpperCase() !== 'Z') {
    const digits = offset.slice(1).replace(':', '')
    const [hours, minutes] = [Number(digits.slice(0, 2)), Number(digits.slice(2) || 0)]
    if (hours > 23 || minutes > 59) return null
    shift = (offset.startsWith('-') ? -1 : 1) * (hours * HOUR + minutes * MINUTE)
  }
  return valid(Date.UTC(year, month - 1, day, hour, minute, second, ms) - shift)
}

/** Offset of `zone` from UTC at `t`, in ms. */
function offsetAt(t: number, zone: string): number {
  const p = wallParts(t, zone)
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / SECOND) * SECOND
}

const formats = new Map<string, Intl.DateTimeFormat>()
function formatter(locale: string, zone: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${zone}|${JSON.stringify(options)}`
  let format = formats.get(key)
  if (!format) {
    format = new Intl.DateTimeFormat(locale, { ...options, timeZone: zone })
    formats.set(key, format)
  }
  return format
}

/** The finest part of the wall clock any of `times` uses. */
export function precisionOf(times: readonly number[], zone: string): TimePrecision {
  let out: TimePrecision = 'day'
  for (const t of times) {
    if (t % SECOND !== 0) return 'millisecond'
    if (out === 'second') continue
    const p = wallParts(t, zone)
    if (p.second) out = 'second'
    else if (p.hour || p.minute) out = 'minute'
  }
  return out
}

const CLOCK: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' }
const PRECISION: Record<TimePrecision, Intl.DateTimeFormatOptions> = {
  day: {},
  minute: CLOCK,
  second: { ...CLOCK, second: '2-digit' },
  millisecond: { ...CLOCK, second: '2-digit', fractionalSecondDigits: 3 },
}

/** Full date text for tooltips, the summary and the data table. A wall time that happens twice carries its offset name. */
export function formatTime(t: number, o: { zone: string; locale: string; precision: TimePrecision }): string {
  const options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric', ...PRECISION[o.precision] }
  if (o.precision !== 'day') {
    const before = offsetAt(t - DAY, o.zone)
    const after = offsetAt(t + DAY, o.zone)
    if (before !== after) {
      const wall = t + offsetAt(t, o.zone)
      const twice = [before, after].every((offset) => offsetAt(wall - offset, o.zone) === offset)
      if (twice) options.timeZoneName = 'short'
    }
  }
  return formatter(o.locale, o.zone, options).format(t)
}

/** The unit a change over time is quoted in, chosen from the span of the data. */
export function trendUnit(span: number): { unit: 'second' | 'minute' | 'hour' | 'day' | 'year'; ms: number } {
  if (span < 2 * MINUTE) return { unit: 'second', ms: SECOND }
  if (span < 2 * HOUR) return { unit: 'minute', ms: MINUTE }
  if (span < 2 * DAY) return { unit: 'hour', ms: HOUR }
  if (span < 2 * YEAR) return { unit: 'day', ms: DAY }
  return { unit: 'year', ms: YEAR }
}

interface Step {
  unit: ChartTimeUnit
  n: number
  /** Approximate length. */
  ms: number
}

const steps = (unit: ChartTimeUnit, ms: number, ns: number[]): Step[] => ns.map((n) => ({ unit, n, ms: n * ms }))
const STEPS: readonly Step[] = [
  ...steps('millisecond', 1, [1, 2, 5, 10, 20, 50, 100, 200, 500]),
  ...steps('second', SECOND, [1, 2, 5, 10, 15, 30]),
  ...steps('minute', MINUTE, [1, 2, 5, 10, 15, 30]),
  ...steps('hour', HOUR, [1, 2, 3, 6, 12]),
  ...steps('day', DAY, [1, 2]),
  ...steps('week', 7 * DAY, [1, 2]),
  ...steps('month', MONTH, [1, 2, 3, 6]),
  ...steps('year', YEAR, [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000, 2000, 5000]),
]

/** Round wall-clock times below a day, stepped in real time so both passes through a repeated hour are seen. */
function clockTicks(min: number, max: number, size: number, zone: string): number[] {
  const offsets = new Set<number>([offsetAt(max, zone)])
  for (let t = min; t < max; t += OFFSET_SAMPLE) offsets.add(offsetAt(t, zone))
  const found: { t: number; wall: number }[] = []
  for (const offset of offsets) {
    for (let wall = Math.ceil((min + offset) / size) * size; wall - offset <= max; wall += size) {
      if (offsetAt(wall - offset, zone) === offset) found.push({ t: wall - offset, wall })
    }
  }
  // The first pass wins: a clock time is never printed twice.
  const seen = new Set<number>()
  return found
    .sort((a, b) => a.t - b.t)
    .filter((f) => !seen.has(f.wall) && !!seen.add(f.wall))
    .map((f) => f.t)
}

function calendarTicks(min: number, max: number, step: Step, zone: string): number[] {
  const first = wallParts(min, zone)
  const out: number[] = []
  const push = (year: number, month: number, day: number): boolean => {
    const t = zonedToInstant(year, month, day, 0, 0, zone)
    if (t >= min && t <= max && t !== out.at(-1)) out.push(t)
    return t <= max
  }
  if (step.unit === 'day' || step.unit === 'week') {
    const size = step.unit === 'week' ? 7 * step.n : step.n
    const origin = step.unit === 'week' ? MONDAY : 0
    let day = Math.floor(Date.UTC(first.year, first.month - 1, first.day) / DAY)
    day += (((origin - day) % size) + size) % size
    for (; ; day += size) {
      const d = new Date(day * DAY)
      if (!push(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())) return out
    }
  }
  const size = step.unit === 'year' ? 12 * step.n : step.n
  for (let month = Math.ceil((first.year * 12 + first.month - 1) / size) * size; ; month += size) {
    if (!push(Math.floor(month / 12), (month % 12) + 1, 1)) return out
  }
}

function build(min: number, max: number, step: Step, zone: string): number[] {
  return step.ms < DAY ? clockTicks(min, max, step.ms, zone) : calendarTicks(min, max, step, zone)
}

interface Labelled {
  text: string
  /** Text may repeat only across groups (the same clock time on another day, after a date). */
  group: string
}

/** Tick text for one step: the larger unit appears where it changes. */
function labelTicks(times: readonly number[], unit: ChartTimeUnit, zone: string, locale: string): Labelled[] {
  const text = (t: number, options: Intl.DateTimeFormatOptions) => formatter(locale, zone, options).format(t)
  const date: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
  const clock: Intl.DateTimeFormatOptions =
    unit === 'millisecond' ? { minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 } : unit === 'second' ? { ...CLOCK, second: '2-digit' } : CLOCK
  let previous: ReturnType<typeof wallParts> | undefined
  return times.map((t) => {
    const p = wallParts(t, zone)
    const before = previous
    previous = p
    if (unit === 'year') return { text: text(t, { year: 'numeric' }), group: '' }
    if (unit === 'month') return { text: text(t, p.month === 1 ? { year: 'numeric' } : { month: 'short' }), group: String(p.year) }
    if (unit === 'day' || unit === 'week') {
      const newYear = before ? before.year !== p.year : p.month === 1 && p.day === 1
      return { text: text(t, newYear ? { ...date, year: 'numeric' } : date), group: String(p.year) }
    }
    const group = `${p.year}-${p.month}-${p.day}`
    if (!p.hour && !p.minute && !p.second && t % SECOND === 0) return { text: text(t, date), group }
    const newDay = before !== undefined && (before.day !== p.day || before.month !== p.month || before.year !== p.year)
    return { text: text(t, newDay ? { ...date, ...clock } : clock), group }
  })
}

function place(t: number, label: string, o: TimeTickOptions): TimeTick {
  const x = o.position(t)
  return { t, x, anchor: edgeAnchor(x, label, o.viewWidth, o.fontPx ?? 12), text: label }
}

function extentOf(tick: TimeTick, fontPx: number): [number, number] {
  const w = estimateTextWidth(tick.text, fontPx)
  const left = tick.anchor === 'start' ? tick.x : tick.anchor === 'end' ? tick.x - w : tick.x - w / 2
  return [left, left + w]
}

/** The only label of an axis, kept inside a chart narrower than its full text. */
function alone(t: number, label: string, o: TimeTickOptions): TimeTick {
  const fontPx = o.fontPx ?? 12
  const tick = place(t, label, o)
  const [left, right] = extentOf(tick, fontPx)
  if (left >= 0 && right <= o.viewWidth) return tick
  let text = label
  if (!o.format && estimateTextWidth(text, fontPx) > o.viewWidth) text = formatTime(t, { zone: o.zone, locale: o.locale, precision: 'day' })
  text = fitText(text, o.viewWidth, fontPx)
  const half = estimateTextWidth(text, fontPx) / 2
  return { t, x: Math.max(half, Math.min(o.viewWidth - half, tick.x)), anchor: 'middle', text }
}

/**
 * Ticks for [min, max] on the finest round step whose labels neither overlap nor repeat. When no step fits, the labels
 * of the coarsest one are thinned.
 */
export function timeTicks(o: TimeTickOptions): { unit: ChartTimeUnit; ticks: TimeTick[] } {
  const { min, max, zone, locale } = o
  const fontPx = o.fontPx ?? 12
  if (!(max > min)) {
    const precision = precisionOf([min], zone)
    const unit: ChartTimeUnit = precision === 'day' ? 'day' : precision
    const label = o.format ? o.format(min, unit) : formatTime(min, { zone, locale, precision })
    return { unit, ticks: [alone(min, label, o)] }
  }
  const span = max - min
  // At least two, so a step close to the span itself stays a candidate.
  const most = Math.max(2, Math.min(MAX_TICKS, Math.floor(o.plotWidth / TICK_ROOM)))
  const fits = (ticks: TimeTick[]) => ticks.every((tick, i) => !i || extentOf(ticks[i - 1]!, fontPx)[1] + GAP <= extentOf(tick, fontPx)[0])
  const labelled = (step: Step, times: number[]) => {
    const labels = o.format ? times.map((t) => ({ text: o.format!(t, step.unit), group: '' })) : labelTicks(times, step.unit, zone, locale)
    const seen = new Set<string>()
    return times.flatMap((t, i) => {
      const key = `${labels[i]!.group}|${labels[i]!.text}`
      if (seen.has(key)) return []
      seen.add(key)
      return [place(t, labels[i]!.text, o)]
    })
  }
  let fallback: { unit: ChartTimeUnit; ticks: TimeTick[] } | undefined
  for (const step of STEPS) {
    const estimate = span / step.ms
    if (estimate > MAX_BUILT || (estimate > most && step !== STEPS.at(-1))) continue
    const times = build(min, max, step, zone)
    if (!times.length) continue
    const ticks = labelled(step, times)
    // A caller's formatter may be coarser than every step, so its repeats are dropped instead of rejected.
    if ((o.format || ticks.length === times.length) && fits(ticks)) return { unit: step.unit, ticks }
    fallback = { unit: step.unit, ticks }
  }
  // Every step coarse enough missed the range: take the coarsest one that does not.
  for (let i = STEPS.length - 1; !fallback && i >= 0; i--) {
    const step = STEPS[i]!
    if (span / step.ms > MAX_BUILT) break
    const times = build(min, max, step, zone)
    if (times.length) fallback = { unit: step.unit, ticks: labelled(step, times) }
  }
  if (!fallback) {
    const label = o.format ? o.format(min, 'day') : formatTime(min, { zone, locale, precision: precisionOf([min], zone) })
    return { unit: 'day', ticks: [alone(min, label, o)] }
  }
  const kept: TimeTick[] = []
  for (const tick of fallback.ticks) if (!kept.length || fits([kept.at(-1)!, tick])) kept.push(tick)
  if (kept.length === 1) return { unit: fallback.unit, ticks: [alone(kept[0]!.t, kept[0]!.text, o)] }
  return { unit: fallback.unit, ticks: kept }
}
