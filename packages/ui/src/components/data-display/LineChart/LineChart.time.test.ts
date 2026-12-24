import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, onErrorCaptured } from 'vue'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import LineChart from './LineChart.vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import { configureStrictMode } from '../../../lib/contract'

const m = (props: Record<string, unknown>) => mount(LineChart, { props: { label: 'Sample', ...props } as never })
const times = ['2026-03-01T00:00:00Z', '2026-03-01T01:00:00Z', '2026-03-01T04:00:00Z']
const base = { times, series: [{ name: 'Load', data: [1, 2, 3] }] }
const xs = (w: ReturnType<typeof m>) => w.findAll('[data-slot="line-chart-dot"]').map((d) => Number(d.attributes('cx')))
const axis = (w: ReturnType<typeof m>) => w.findAll('[data-slot="line-chart-category"]').map((c) => c.text())
const titles = (w: ReturnType<typeof m>) => w.findAll('[data-slot="line-chart-dot"] title').map((t) => t.text())
const rows = (w: ReturnType<typeof m>) => w.findAll('[data-slot="chart-data-table"] tbody th').map((t) => t.text())

describe('LineChart: time axis', () => {
  it('places points at their true position in time', () => {
    const [a, b, c] = xs(m(base))
    expect((c! - b!) / (b! - a!)).toBeCloseTo(3, 1)
  })
  it('accepts epoch ms and Date like ISO strings', () => {
    const expected = xs(m(base))
    expect(xs(m({ ...base, times: times.map((t) => Date.parse(t)) }))).toEqual(expected)
    expect(xs(m({ ...base, times: times.map((t) => new Date(t)) }))).toEqual(expected)
  })
  it('draws time ticks, and tooltips, table and summary say when', () => {
    const w = m(base)
    expect(axis(w)).toContain('2:00 AM')
    expect(titles(w)[1]).toBe('Mar 1, 2026, 1:00 AM, Load: 2')
    expect(w.find('[data-slot="chart-data-table"] thead th').text()).toBe('Time')
    expect(rows(w)).toEqual(['Mar 1, 2026, 12:00 AM', 'Mar 1, 2026, 1:00 AM', 'Mar 1, 2026, 4:00 AM'])
    expect(w.find('svg').attributes('aria-label')).toContain('Sample') 
    expect(mount(LineChart, { props: base as never }).find('svg').attributes('aria-label')).toBe(
      'Line chart: 3 points per series, 1 series, values from 1 to 3, from Mar 1, 2026, 12:00 AM to Mar 1, 2026, 4:00 AM',
    )
  })
  it('labels name the points beside their time', () => {
    const w = m({ ...base, labels: ['Start', '', 'Deploy'] })
    expect(rows(w)).toEqual(['Start, Mar 1, 2026, 12:00 AM', 'Mar 1, 2026, 1:00 AM', 'Deploy, Mar 1, 2026, 4:00 AM'])
    expect(axis(w)).not.toContain('Deploy')
  })
  it('keeps a missing value as a gap', () => {
    const w = m({ times: [0, 1, 2, 3, 4].map((h) => h * 3_600_000), series: [{ name: 's', data: [1, 2, Number.NaN, 4, 5] }] })
    expect(w.find('[data-slot="line-chart-line"]').attributes('d')!.match(/M/g)).toHaveLength(2)
  })
  it.each([
    ['one point', [times[0]], [5]],
    ['identical times', [times[0], times[0], times[0]], [1, 2, 3]],
  ])('%s: centred, no division by zero', (_n, at, data) => {
    for (const curve of ['linear', 'smooth', 'step']) {
      const w = m({ times: at, series: [{ name: 's', data }], curve, area: true, showDots: true, width: 400, maxPoints: 2 })
      expect(w.html()).not.toMatch(/NaN|Infinity/)
      expect(new Set(xs(w)).size).toBe(1)
      expect(axis(w)).toHaveLength(1)
    }
  })
  it('stacked area and curves use the true positions', () => {
    const w = m({ times, series: [{ name: 'a', data: [1, 2, 3] }, { name: 'b', data: [1, 1, 1] }], variant: 'area', stacked: true, curve: 'step', showDots: true })
    const x = xs(w).slice(0, 3)
    for (const d of w.findAll('[data-slot="line-chart-area"]').map((a) => a.attributes('d')!)) expect(d).toContain(`H${x[1]}`)
  })
  it('maxPoints keeps true positions and every row of the table', () => {
    const at = [...Array.from({ length: 50 }, (_, i) => i * 1000), ...Array.from({ length: 5 }, (_, i) => (i + 1) * 3_600_000)]
    const w = m({ times: at, series: [{ name: 's', data: at.map((_, i) => i % 9) }], maxPoints: 12, showDots: true })
    expect(xs(w).length).toBeLessThanOrEqual(12)
    expect(rows(w)).toHaveLength(55)
  })
  it('date-only strings are calendar days in every zone', () => {
    for (const timeZone of ['America/Los_Angeles', 'Pacific/Auckland', 'UTC']) {
      const w = m({ times: ['2026-03-07', '2026-03-09'], series: [{ name: 's', data: [1, 2] }], timeZone })
      expect(rows(w)).toEqual(['Mar 7, 2026', 'Mar 9, 2026'])
      expect(axis(w)).toContain('Mar 8')
    }
  })
  it('zone: prop, then ConfigProvider, then UTC, never the device', () => {
    const one = { times: [Date.parse('2026-03-01T23:30:00Z')], series: [{ name: 's', data: [1] }], label: 'Sample' }
    expect(rows(m(one))).toEqual(['Mar 1, 2026, 11:30 PM'])
    const provided = (extra: object) => mount({ render: () => h(ConfigProvider, { timeZone: 'Asia/Tokyo', locale: 'de-DE' }, () => h(LineChart, { ...one, ...extra } as never)) })
    expect(provided({}).find('tbody th').text()).toBe('2. März 2026, 8:30')
    expect(provided({ timeZone: 'UTC', locale: 'en' }).find('tbody th').text()).toBe('Mar 1, 2026, 11:30 PM')
    expect(rows(m({ ...one, timeZone: 'Not/AZone' }))).toEqual(['Mar 1, 2026, 11:30 PM'])
  })
  it('renders the same on the server', async () => {
    const html = await renderToString(createSSRApp({ render: () => h(LineChart, { ...base, label: 'Sample' } as never) }))
    expect(html).toContain('2:00 AM')
    expect(html).toContain('viewBox="0 0 480 240"')
  })
  it('timeFormatter replaces tick and tooltip text', () => {
    const seen: string[] = []
    const w = m({
      ...base,
      timeFormatter: (t: Date, c: { kind: string; timeZone: string }) => {
        seen.push(c.kind)
        return `${c.kind === 'tick' ? 'T' : 'P'}${t.getUTCHours()}:${c.timeZone}`
      },
    })
    expect(axis(w)[0]).toBe('T0:UTC')
    expect(rows(w)[1]).toBe('P1:UTC')
    expect(new Set(seen)).toEqual(new Set(['tick', 'tooltip']))
  })
  it('narrow, RTL and German', () => {
    const w = m({ ...base, width: 200, locale: 'de-DE' })
    expect(axis(w).length).toBeGreaterThan(0)
    expect(rows(w)[0]).toBe('1. März 2026, 0:00')
    const rtl = m({ ...base, locale: 'ar-EG', dir: 'rtl' })
    const x = rtl.findAll('[data-slot="line-chart-category"]').map((c) => Number(c.attributes('x')))
    expect(x).toEqual([...x].sort((a, b) => a - b))
    expect(xs(rtl)).toEqual([...xs(rtl)].sort((a, b) => a - b))
  })
  it('full grid draws a line per tick', () => {
    const w = m({ ...base, grid: 'full' })
    expect(w.findAll('[data-slot="line-chart-grid-vertical"]')).toHaveLength(axis(w).length)
  })
  it('sorts and skips bad times when strict mode is off', () => {
    const w = m({ times: ['2026-03-02', 'nope', '2026-03-01'], series: [{ name: 's', data: [2, 9, 1] }] })
    expect(rows(w)).toEqual(['Mar 1, 2026', 'Mar 2, 2026'])
    expect(w.findAll('tbody td').map((t) => t.text())).toEqual(['1', '2'])
    expect(m({ times: ['nope'], series: [{ name: 's', data: [1] }] }).find('[data-slot="line-chart-empty"]').exists()).toBe(true)
  })
})

describe('LineChart: time contracts', () => {
  beforeEach(() => configureStrictMode('throw'))
  afterEach(() => configureStrictMode('off'))
  const violations = async (props: Record<string, unknown>) => {
    const seen: string[] = []
    const Catch = defineComponent({
      setup(_p, { slots }) {
        onErrorCaptured((e) => {
          seen.push(e.message)
          return false
        })
        return () => slots.default?.()
      },
    })
    mount({ render: () => h(Catch, null, { default: () => h(LineChart, { label: 'Sample', ...props } as never) }) })
    await flushPromises()
    await new Promise((r) => setTimeout(r, 0))
    return seen.join('\n')
  }
  const series = [{ name: 's', data: [1, 2] }]
  it('accepts times without labels, equal times included', async () => {
    expect(await violations({ times: ['2026-03-01', '2026-03-01'], series })).toBe('')
  })
  it.each([
    ['not an array', { times: '2026-03-01', series }, '`times` must be an array'],
    ['labels length', { times: ['2026-03-01', '2026-03-02'], labels: ['a'], series }, '`labels` has 1 entries and `times` has 2'],
    ['series length', { times: ['2026-03-01'], series }, 'series 1 has 2 values and `times` has 1'],
    ['unparseable', { times: ['2026-03-01', 'soon'], series }, 'time 2 cannot be read'],
    ['unsorted', { times: ['2026-03-02', '2026-03-01'], series }, 'time 2 is earlier than the one before'],
    ['neither', { series }, 'requires `labels`'],
  ])('%s throws', async (_n, props, message) => {
    expect(await violations(props)).toContain(message)
  })
})
