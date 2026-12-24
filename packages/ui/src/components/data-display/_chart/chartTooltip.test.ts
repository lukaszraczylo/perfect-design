import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick, type Component } from 'vue'
import BarChart from '../BarChart/BarChart.vue'
import LineChart from '../LineChart/LineChart.vue'
import BulletChart from '../BulletChart/BulletChart.vue'
import CalendarHeatmap from '../CalendarHeatmap/CalendarHeatmap.vue'
import DonutChart from '../DonutChart/DonutChart.vue'
import FunnelChart from '../FunnelChart/FunnelChart.vue'
import Heatmap from '../Heatmap/Heatmap.vue'
import RadarChart from '../RadarChart/RadarChart.vue'
import Sankey from '../Sankey/Sankey.vue'
import ScatterChart from '../ScatterChart/ScatterChart.vue'
import UptimeBar from '../UptimeBar/UptimeBar.vue'
import WaterfallChart from '../WaterfallChart/WaterfallChart.vue'

const series = [{ name: 'Sample A', data: [1, 2, 3, 4] }, { name: 'Sample B', data: [4, 3, Number.NaN, 1] }]
const labels = ['q1', 'q2', 'q3', 'q4']
const times = ['2025-01-01', '2025-01-02', '2025-01-03', '2025-01-04']

const status = (w: ReturnType<typeof mount>) => w.find('[data-slot="chart-tooltip-status"]').text()
const plot = (w: ReturnType<typeof mount>) => w.find('[data-slot="chart-plot"]')

afterEach(() => {
  document.documentElement.removeAttribute('dir')
})

describe.each([
  ['LineChart', LineChart, 'line-chart'],
  ['BarChart', BarChart, 'bar-chart'],
] as const)('%s tooltip', (_name, Chart, slot) => {
  const make = (extra: Record<string, unknown> = {}) => mount(Chart, { props: { labels, series, label: 'Sample', tooltip: true, ...extra }, attachTo: document.body })

  it('is off by default: no plot wrapper, native titles stay', () => {
    const w = mount(Chart, { props: { labels, series, label: 'Sample' } })
    expect(plot(w).exists()).toBe(false)
    expect(w.find(`[data-slot="${slot}-svg"] title`).exists()).toBe(true)
  })

  it('reads all series at the point chosen with the keyboard and clears on Escape', async () => {
    const w = make()
    expect(w.find(`[data-slot="${slot}-svg"] title`).exists()).toBe(false)
    expect(plot(w).attributes('tabindex')).toBe('0')
    await plot(w).trigger('keydown', { key: 'End' })
    expect(status(w)).toBe('q4, Sample A: 4, Sample B: 1')
    expect(w.find('[data-slot="chart-tooltip"]').exists()).toBe(true)
    expect(w.find(`[data-slot="${slot}-cursor"]`).exists()).toBe(true)
    await plot(w).trigger('keydown', { key: 'ArrowLeft' })
    expect(status(w)).toContain('q3')
    expect(status(w)).toContain('Sample B: n/a')
    await plot(w).trigger('keydown', { key: 'Escape' })
    expect(w.find('[data-slot="chart-tooltip"]').exists()).toBe(false)
    expect(w.emitted('update:cursor')!.at(-1)).toEqual([null])
    w.unmount()
  })

  it('picks the nearest point on a tap and keeps it when the finger lifts', async () => {
    const w = make()
    await plot(w).trigger('pointerdown', { clientX: 1000, pointerType: 'touch' })
    await plot(w).trigger('pointerleave', { pointerType: 'touch' })
    expect(status(w)).toContain('q4')
    await plot(w).trigger('pointermove', { clientX: 0, pointerType: 'mouse' })
    expect(status(w)).toContain('q1')
    await plot(w).trigger('pointerleave', { pointerType: 'mouse' })
    expect(status(w)).toBe('')
    w.unmount()
  })

  it('follows a cursor set by the parent without announcing it', async () => {
    const w = make({ cursor: 1 })
    await nextTick()
    expect(w.find('[data-slot="chart-tooltip-title"]').text()).toBe('q2')
    expect(status(w)).toBe('')
    await w.setProps({ cursor: 99 })
    expect(w.find('[data-slot="chart-tooltip-title"]').text()).toBe('q4')
    await w.setProps({ cursor: null })
    expect(w.find('[data-slot="chart-tooltip"]').exists()).toBe(false)
    w.unmount()
  })

  it('keeps left to right drawing order on a right-to-left page', async () => {
    document.documentElement.dir = 'rtl'
    const w = make()
    await plot(w).trigger('keydown', { key: 'ArrowRight' })
    expect(status(w)).toContain('q1')
    expect(w.find('[data-slot="chart-tooltip"] bdi').exists()).toBe(true)
    w.unmount()
  })
})

describe('time axis cursor', () => {
  it('speaks epoch milliseconds and takes the nearest time', async () => {
    const w = mount(LineChart, { props: { times, series, label: 'Sample', tooltip: true, cursor: Date.parse('2025-01-02T10:00Z') }, attachTo: document.body })
    await nextTick()
    expect(w.find('[data-slot="chart-tooltip-title"]').text()).toContain('2')
    await w.find('[data-slot="chart-plot"]').trigger('keydown', { key: 'ArrowRight' })
    expect(w.emitted('update:cursor')!.at(-1)).toEqual([Date.parse('2025-01-03')])
    w.unmount()
  })
})

describe('BarChart maxPoints', () => {
  const many = Array.from({ length: 500 }, (_, i) => (i === 250 ? 999 : i % 7))
  const props = { labels: many.map((_, i) => `c${i}`), series: [{ name: 'Sample', data: many }], label: 'Sample' }

  it('draws a capped number of bars, keeps the peak and the ends, and tables everything up to the cut', () => {
    const w = mount(BarChart, { props: { ...props, maxPoints: 20 } })
    const bars = w.findAll('[data-slot="bar-chart-bar"]')
    expect(bars.length).toBeLessThanOrEqual(20)
    const drawn = bars.map((b) => Number(b.attributes('data-index')))
    expect(drawn).toContain(0)
    expect(drawn).toContain(250)
    expect(drawn).toContain(499)
    expect(w.find('caption').text()).toContain('500')
  })

  it('draws every bar without it', () => {
    expect(mount(BarChart, { props }).findAll('[data-slot="bar-chart-bar"]')).toHaveLength(500)
  })
})

const mark = (name: string, Chart: Component, props: Record<string, unknown>) => ({ name, Chart, props })
const MARK_CHARTS = [
  mark('ScatterChart', ScatterChart, { label: 'Sample', points: [{ x: 1, y: 2 }, { x: 2, y: 3 }] }),
  mark('RadarChart', RadarChart, { label: 'Sample', axes: ['a', 'b', 'c'], series: [{ name: 'Sample', data: [1, 2, 3] }] }),
  mark('DonutChart', DonutChart, { label: 'Sample', data: [{ label: 'a', value: 1 }, { label: 'b', value: 2 }] }),
  mark('FunnelChart', FunnelChart, { label: 'Sample', stages: [{ label: 'a', value: 10 }, { label: 'b', value: 5 }] }),
  mark('WaterfallChart', WaterfallChart, { label: 'Sample', items: [{ label: 'a', value: 10, type: 'total' }, { label: 'b', value: -5 }] }),
  mark('BulletChart', BulletChart, { label: 'Sample', bullets: [{ label: 'a', value: 5, target: 8, ranges: [3, 10] }] }),
  mark('CalendarHeatmap', CalendarHeatmap, { label: 'Sample', data: [{ date: '2025-01-02', value: 3 }, { date: '2025-01-03', value: 4 }] }),
  mark('Heatmap', Heatmap, { label: 'Sample', values: [[1, 2], [3, 4]] }),
  mark('Sankey', Sankey, { label: 'Sample', nodes: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], links: [{ source: 'a', target: 'b', value: 3 }] }),
  mark('UptimeBar', UptimeBar, { label: 'Sample', segments: ['up', 'down'] }),
]

describe.each(MARK_CHARTS)('$name tooltip', ({ Chart, props }) => {
  const make = (extra: Record<string, unknown> = {}) => mount(Chart, { props: { ...props, ...extra }, attachTo: document.body })

  it('adds nothing unless asked for', () => {
    const w = make()
    expect(plot(w).exists()).toBe(false)
    expect(w.find('[data-tip]').exists()).toBe(false)
    w.unmount()
  })

  it('walks the marks with the keyboard, shows the same text as the native title and clears on Escape', async () => {
    const w = make({ tooltip: true })
    const stops = w.findAll('[data-tip]')
    expect(stops.length).toBeGreaterThan(0)
    await plot(w).trigger('keydown', { key: 'Home' })
    expect(status(w)).toBe(stops[0]!.attributes('data-tip'))
    expect(w.find('[data-slot="chart-tooltip-title"]').text()).toBe(status(w))
    await plot(w).trigger('keydown', { key: 'End' })
    expect(status(w)).toBe(stops.at(-1)!.attributes('data-tip'))
    await plot(w).trigger('keydown', { key: 'Escape' })
    expect(w.find('[data-slot="chart-tooltip"]').exists()).toBe(false)
    w.unmount()
  })

  it('shows a mark on tap, on a right-to-left page too', async () => {
    document.documentElement.dir = 'rtl'
    const w = make({ tooltip: true })
    const first = w.find('[data-tip]')
    await first.trigger('pointerdown', { pointerType: 'touch' })
    expect(status(w)).toBe(first.attributes('data-tip'))
    w.unmount()
  })
})
