import { describe, expect, it } from 'vitest'
import { estimateTextWidth } from './chartKit'
import { formatTime, parseTime, precisionOf, timeTicks, trendUnit, type TimeTick } from './timeScale'

const at = (iso: string) => Date.parse(iso)
const axis = (from: string, to: string, width = 600, zone = 'UTC', locale = 'en') => {
  const min = at(from)
  const max = at(to)
  const position = (t: number) => (max > min ? 40 + ((t - min) / (max - min)) * (width - 52) : width / 2)
  return timeTicks({ min, max, zone, locale, position, viewWidth: width, plotWidth: width - 52 })
}
const texts = (r: { ticks: TimeTick[] }) => r.ticks.map((t) => t.text)
const span = (t: TimeTick) => {
  const w = estimateTextWidth(t.text, 12)
  const left = t.anchor === 'start' ? t.x : t.anchor === 'end' ? t.x - w : t.x - w / 2
  return [left, left + w]
}
const noOverlap = (r: { ticks: TimeTick[] }, width: number) => {
  r.ticks.forEach((t, i) => {
    const [a, b] = span(t)
    expect(a).toBeGreaterThanOrEqual(-0.5)
    expect(b).toBeLessThanOrEqual(width + 0.5)
    if (i) expect(a!).toBeGreaterThan(span(r.ticks[i - 1]!)[1]!)
  })
}

describe('parseTime', () => {
  it('reads Date, epoch ms and ISO strings', () => {
    const t = at('2026-03-01T10:30:00Z')
    expect(parseTime(new Date(t), 'UTC')).toBe(t)
    expect(parseTime(t, 'UTC')).toBe(t)
    expect(parseTime('2026-03-01T10:30:00Z', 'Asia/Tokyo')).toBe(t)
    expect(parseTime('2026-03-01T19:30:00+09:00', 'UTC')).toBe(t)
    expect(parseTime('2026-03-01T10:30:00.250Z', 'UTC')).toBe(t + 250)
  })
  it('a date-only string is that calendar day in the zone, and a time without offset is wall time there', () => {
    for (const zone of ['UTC', 'America/Los_Angeles', 'Pacific/Auckland', 'America/Havana']) {
      const t = parseTime('2026-03-08', zone)!
      expect(formatTime(t, { zone, locale: 'en', precision: 'day' })).toBe('Mar 8, 2026')
    }
    expect(parseTime('2026-01-15T09:00', 'America/New_York')).toBe(at('2026-01-15T14:00:00Z'))
  })
  it('rejects what it cannot read', () => {
    for (const bad of ['', 'yesterday', '2026-02-30', '2026-13-01', '2026-01-01T25:00', '03/01/2026', Number.NaN, Infinity, 9e15, new Date('x'), null, undefined, {}]) {
      expect(parseTime(bad, 'UTC')).toBeNull()
    }
    expect(parseTime('2028-02-29', 'UTC')).not.toBeNull()
  })
})

describe('timeTicks', () => {
  it('uses round steps inside one minute', () => {
    const r = axis('2026-03-01T10:00:00Z', '2026-03-01T10:01:00Z')
    expect(r.unit).toBe('second')
    expect(r.ticks.length).toBeGreaterThan(2)
    for (const t of r.ticks) expect(t.t % 5000).toBe(0)
    noOverlap(r, 600)
  })
  it('handles sub-second spans', () => {
    const r = axis('2026-03-01T10:00:00.000Z', '2026-03-01T10:00:00.800Z')
    expect(r.unit).toBe('millisecond')
    expect(new Set(texts(r)).size).toBe(r.ticks.length)
  })
  it('shows the date where an hour axis crosses midnight', () => {
    const r = axis('2026-03-01T20:00:00Z', '2026-03-02T04:00:00Z')
    expect(r.unit).toBe('hour')
    expect(texts(r)).toContain('Mar 2')
    expect(texts(r)).toContain('10:00 PM')
    noOverlap(r, 600)
  })
  it('a year of months, with the year where it changes', () => {
    const r = axis('2026-03-15T00:00:00Z', '2027-03-15T00:00:00Z')
    expect(r.unit).toBe('month')
    expect(texts(r)).toContain('2027')
    expect(texts(r)).toContain('May')
    noOverlap(r, 600)
  })
  it('month ticks start each month whatever its length, and leap days count', () => {
    const r = axis('2028-01-01T00:00:00Z', '2028-05-01T00:00:00Z', 420)
    expect(r.unit).toBe('month')
    expect(r.ticks.map((t) => new Date(t.t).toISOString().slice(0, 10))).toEqual(['2028-01-01', '2028-02-01', '2028-03-01', '2028-04-01', '2028-05-01'])
    expect(texts(axis('2028-02-27T00:00:00Z', '2028-03-02T00:00:00Z'))).toContain('Feb 29')
  })
  it('weeks start on Monday and years step roundly', () => {
    const w = axis('2026-03-01T00:00:00Z', '2026-04-10T00:00:00Z')
    expect(w.unit).toBe('week')
    for (const t of w.ticks) expect(new Date(t.t).getUTCDay()).toBe(1)
    const y = axis('1990-06-01T00:00:00Z', '2040-06-01T00:00:00Z')
    expect(y.unit).toBe('year')
    for (const t of y.ticks) expect(Number(t.text) % 5).toBe(0)
  })
  it.each([
    ['Europe/Warsaw', '2026-03-28T22:00:00Z', '2026-03-29T05:00:00Z'],
    ['Europe/Warsaw', '2026-10-24T22:00:00Z', '2026-10-25T05:00:00Z'],
    ['America/New_York', '2026-03-08T04:00:00Z', '2026-03-08T11:00:00Z'],
    ['America/New_York', '2026-11-01T03:00:00Z', '2026-11-01T10:00:00Z'],
  ])('%s hours across a DST change stay round, ordered and unique (%s)', (zone, from, to) => {
    const r = axis(from, to, 900, zone)
    expect(r.unit).toBe('hour')
    expect(new Set(texts(r)).size).toBe(r.ticks.length)
    const minutes = new Intl.DateTimeFormat('en', { timeZone: zone, minute: '2-digit' })
    for (const t of r.ticks) expect(Number(minutes.format(t.t))).toBe(0)
    expect([...r.ticks].sort((a, b) => a.t - b.t)).toEqual(r.ticks)
    noOverlap(r, 900)
  })
  it('the repeated hour alone still has ticks', () => {
    const r = axis('2026-11-01T06:00:00Z', '2026-11-01T06:59:00Z', 600, 'America/New_York')
    expect(r.ticks.length).toBeGreaterThan(2)
  })
  it.each(['Europe/Warsaw', 'America/New_York', 'America/Havana', 'Australia/Lord_Howe'])('%s day ticks are local midnights across DST', (zone) => {
    for (const [from, to] of [['2026-03-05T12:00:00Z', '2026-04-08T12:00:00Z'], ['2026-03-06T12:00:00Z', '2026-03-12T12:00:00Z'], ['2026-10-22T12:00:00Z', '2026-11-05T12:00:00Z']] as const) {
      const r = axis(from, to, 700, zone)
      const hour = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' })
      expect(r.ticks.length).toBeGreaterThan(1)
      for (const t of r.ticks) expect(['00', '01']).toContain(hour.format(t.t))
    }
  })
  it('half-hour zones tick on their own round hours', () => {
    const r = axis('2026-03-01T00:00:00Z', '2026-03-01T08:00:00Z', 700, 'Asia/Kolkata')
    for (const t of r.ticks) expect(new Date(t.t).getUTCMinutes()).toBe(30)
  })
  it('never overlaps or repeats at narrow widths, for any span and locale', () => {
    const spans = [1, 997, 60_000, 3_600_000, 86_400_000, 3 * 86_400_000, 45 * 86_400_000, 366 * 86_400_000, 40 * 366 * 86_400_000]
    for (const locale of ['en', 'de-DE', 'ar-EG', 'ja']) {
      for (const width of [120, 200, 320, 960]) {
        for (const ms of spans) {
          const from = at('2026-03-28T13:17:11.123Z')
          const r = axis(new Date(from).toISOString(), new Date(from + ms).toISOString(), width, 'Europe/Warsaw', locale)
          expect(r.ticks.length).toBeGreaterThan(0)
          noOverlap(r, width)
          r.ticks.forEach((t, i) => i && expect(t.text).not.toBe(r.ticks[i - 1]!.text))
        }
      }
    }
  })
  it('writes German labels', () => {
    expect(texts(axis('2026-01-01T00:00:00Z', '2026-12-31T00:00:00Z', 900, 'UTC', 'de-DE'))).toContain('Mär')
    expect(texts(axis('2026-03-01T10:00:00Z', '2026-03-01T16:00:00Z', 600, 'UTC', 'de-DE'))).toContain('12:00')
  })
  it('a zero span gives one label in the middle', () => {
    const r = axis('2026-03-01T10:30:00Z', '2026-03-01T10:30:00Z')
    expect(r.ticks).toHaveLength(1)
    expect(r.ticks[0]!.x).toBe(300)
    expect(r.ticks[0]!.text).toContain('10:30')
  })
  it.each([40, 90, 160])('keeps the single label inside a %i px chart', (width) => {
    const t = at('2026-03-01T10:30:00Z')
    const r = timeTicks({ min: t, max: t, zone: 'UTC', locale: 'en', position: () => width / 2, viewWidth: width, plotWidth: width })
    const [tick] = r.ticks
    const half = estimateTextWidth(tick!.text, 12) / 2
    expect(tick!.x - half).toBeGreaterThanOrEqual(0)
    expect(tick!.x + half).toBeLessThanOrEqual(width)
  })
  it('a custom formatter is used and its repeats are dropped', () => {
    const min = at('2026-03-01T00:00:00Z')
    const max = at('2026-03-01T06:00:00Z')
    const position = (t: number) => ((t - min) / (max - min)) * 600
    const r = timeTicks({ min, max, zone: 'UTC', locale: 'en', position, viewWidth: 600, plotWidth: 600, format: () => 'same' })
    expect(texts(r)).toEqual(['same'])
  })
})

describe('formatTime', () => {
  it('matches the precision and names the offset of a repeated hour', () => {
    const t = at('2026-03-01T10:30:05Z')
    expect(formatTime(t, { zone: 'UTC', locale: 'en', precision: 'minute' })).toBe('Mar 1, 2026, 10:30 AM')
    expect(formatTime(t, { zone: 'UTC', locale: 'en', precision: 'second' })).toBe('Mar 1, 2026, 10:30:05 AM')
    const opts = { zone: 'America/New_York', locale: 'en', precision: 'minute' } as const
    const a = formatTime(at('2026-11-01T05:30:00Z'), opts)
    const b = formatTime(at('2026-11-01T06:30:00Z'), opts)
    expect(a).not.toBe(b)
    expect(a).toContain('EDT')
    expect(b).toContain('EST')
  })
  it('finds the precision the data needs', () => {
    expect(precisionOf([at('2026-03-01T00:00:00Z')], 'UTC')).toBe('day')
    expect(precisionOf([at('2026-03-01T10:00:00Z')], 'UTC')).toBe('minute')
    expect(precisionOf([at('2026-03-01T10:00:01Z')], 'UTC')).toBe('second')
    expect(precisionOf([at('2026-03-01T10:00:00.5Z')], 'UTC')).toBe('millisecond')
    expect(precisionOf([], 'UTC')).toBe('day')
  })
  it('picks a trend unit from the span', () => {
    expect([30_000, 3_600_000, 86_400_000, 30 * 86_400_000, 900 * 86_400_000].map((s) => trendUnit(s).unit)).toEqual(['second', 'minute', 'hour', 'day', 'year'])
  })
})

it.each(['+99:99', '+24:00', '-01:60'])('parseTime refuses the offset %s', (offset) => {
  expect(parseTime(`2026-01-01T00:00${offset}`, 'UTC')).toBeNull()
})
