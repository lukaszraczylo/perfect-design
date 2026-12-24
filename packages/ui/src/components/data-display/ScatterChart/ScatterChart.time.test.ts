import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, onErrorCaptured } from 'vue'
import ScatterChart from './ScatterChart.vue'
import { configureStrictMode } from '../../../lib/contract'

const m = (props: Record<string, unknown>) => mount(ScatterChart, { props: { label: 'Sample', xType: 'time', ...props } as never })
const points = [
  { x: '2026-03-01T00:00:00Z', y: 1 },
  { x: Date.parse('2026-03-01T01:00:00Z'), y: 3 },
  { x: new Date('2026-03-01T04:00:00Z'), y: 9 },
]
const cx = (w: ReturnType<typeof m>) => w.findAll('[data-slot="scatter-chart-point"]').map((p) => Number(p.attributes('cx')))
const ticks = (w: ReturnType<typeof m>) => w.findAll('[data-slot="scatter-chart-tick-x"]').map((t) => t.text())
const rows = (w: ReturnType<typeof m>) => w.findAll('[data-slot="chart-data-table"] tbody td:nth-of-type(1)').map((t) => t.text())

describe('ScatterChart: time x axis', () => {
  it('positions by time and writes dates, not numbers', () => {
    const w = m({ points })
    const [a, b, c] = cx(w)
    expect((c! - b!) / (b! - a!)).toBeCloseTo(3, 1)
    expect(ticks(w)).toContain('2:00 AM')
    expect(w.find('[data-slot="scatter-chart-point"] title').text()).toContain('x Mar 1, 2026, 12:00 AM, y 1')
    expect(rows(w)[0]).toBe('Mar 1, 2026, 12:00 AM')
    expect(w.findAll('[data-slot="chart-data-table"] thead th')[1]!.text()).toBe('Time')
    expect(w.find('[data-slot="scatter-chart-summary"]').text()).toContain('x from Mar 1, 2026, 12:00 AM to Mar 1, 2026, 4:00 AM')
    expect(w.findAll('[data-slot="scatter-chart-grid-vertical"]')).toHaveLength(ticks(w).length)
    expect(w.find('[data-slot="scatter-chart-zero-x"]').exists()).toBe(false)
  })
  it('the number axis stays the default', () => {
    const w = mount(ScatterChart, { props: { label: 'Sample', points: [{ x: 1_772_323_200_000, y: 1 }, { x: 1_772_330_000_000, y: 2 }] } })
    expect(w.findAll('[data-slot="scatter-chart-tick-x"]')[0]!.text()).toMatch(/[\d.]+T/)
  })
  it.each([[1], [3]])('%i identical instants: centred, no division by zero', (n) => {
    const w = m({ points: Array.from({ length: n }, (_, i) => ({ x: '2026-03-01', y: i })), trend: true, variant: 'connected', maxPoints: 2, width: 400 })
    expect(w.html()).not.toMatch(/NaN|Infinity/)
    expect(new Set(cx(w)).size).toBe(1)
    expect(ticks(w)).toEqual(['Mar 1, 2026'])
  })
  it('states a trend as change per unit of time', () => {
    const w = m({ points: [{ x: '2026-03-01', y: 1 }, { x: '2026-03-11', y: 21 }, { x: '2026-03-21', y: 41 }], trend: true })
    expect(w.find('[data-slot="scatter-chart-trend"] title').text()).toBe('Points: 2 per day (R squared 1)')
    const line = w.find('[data-slot="scatter-chart-trend"]')
    const x = cx(w)
    expect(Number(line.attributes('x1'))).toBeCloseTo(x[0]!, 0)
    expect(Number(line.attributes('x2'))).toBeCloseTo(x[2]!, 0)
    const de = m({ points: [{ x: '2026-03-01', y: 1 }, { x: '2026-03-11', y: 21 }], trend: true, locale: 'de-DE' })
    expect(de.find('[data-slot="scatter-chart-trend"] title').text()).toContain('Tag')
  })
  it('skips unreadable times, and formatters apply', () => {
    const w = m({ points: [...points, { x: 'soon', y: 2 }], timeFormatter: (t: Date) => `h${t.getUTCHours()}` })
    expect(cx(w)).toHaveLength(3)
    expect(rows(w)).toEqual(['h0', 'h1', 'h4'])
    expect(w.find('[data-slot="scatter-chart-summary"]').text()).toContain('1 point skipped')
    expect(ticks(m({ points, xFormatter: (n: number) => `${new Date(n).getUTCHours()}h` }))).toContain('2h')
  })
  it('zone, German locale and narrow width', () => {
    const w = m({ points, timeZone: 'Asia/Tokyo', locale: 'de-DE', width: 200 })
    expect(rows(w)[0]).toBe('1. März 2026, 9:00')
    expect(ticks(w).length).toBeGreaterThan(0)
  })
  it('maxPoints thins by time and keeps the table whole', () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ x: i < 50 ? i * 1000 : (i - 49) * 3_600_000, y: i % 7 }))
    const w = m({ points: many, maxPoints: 12 })
    expect(cx(w).length).toBeLessThanOrEqual(12)
    expect(rows(w)).toHaveLength(60)
  })
})

describe('ScatterChart: time contracts', () => {
  beforeEach(() => configureStrictMode('throw'))
  afterEach(() => configureStrictMode('off'))
  const violations = async (list: unknown[]) => {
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
    mount({ render: () => h(Catch, null, { default: () => h(ScatterChart, { label: 'Sample', xType: 'time', points: list } as never) }) })
    await flushPromises()
    await new Promise((r) => setTimeout(r, 0))
    return seen.join('\n')
  }
  it('accepts unsorted readable times', async () => {
    expect(await violations([{ x: '2026-03-02', y: 1 }, { x: '2026-03-01', y: 2 }])).toBe('')
  })
  it('an unreadable time throws', async () => {
    expect(await violations([{ x: 'soon', y: 1 }])).toContain('point 1 has a time that cannot be read')
  })
})
