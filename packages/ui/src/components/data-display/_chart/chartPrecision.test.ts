import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import BarChart from '../BarChart/BarChart.vue'
import DonutChart from '../DonutChart/DonutChart.vue'
import LineChart from '../LineChart/LineChart.vue'
import ScatterChart from '../ScatterChart/ScatterChart.vue'
import UptimeBar from '../UptimeBar/UptimeBar.vue'
import { formatNumber, niceTicks } from './chartMath'

const line = (data: number[]) => mount(LineChart, { props: { labels: data.map((_, i) => String(i)), series: [{ name: 'S', data }], label: 'x' } })
const unique = (texts: string[]) => expect(new Set(texts).size).toBe(texts.length)

describe('axis and table precision', () => {
  it.each([
    ['small fractions', [0.001, 0.004, 0.002]],
    ['a narrow range around a thousand', [1000, 1100]],
    ['tiny values', [2e-14, 5e-14]],
    ['large close values', [1_700_000_000_000, 1_700_000_100_000]],
  ])('LineChart ticks differ for %s', (_name, data) => {
    unique(line(data).findAll('[data-slot="line-chart-tick"]').map((t) => t.text()))
  })

  it('prints years in full on a scatter axis', () => {
    const w = mount(ScatterChart, { props: { points: [2019, 2020, 2021, 2024].map((x) => ({ x, y: 1 })), label: 'x' } })
    const ticks = w.findAll('[data-slot="scatter-chart-tick-x"]').map((t) => t.text())
    unique(ticks)
    expect(ticks).toContain('2020')
  })

  it('BarChart ticks differ for small fractions', () => {
    const w = mount(BarChart, { props: { labels: ['a'], series: [{ name: 'S', data: [0.004] }], label: 'x' } })
    unique(w.findAll('[data-slot="bar-chart-tick"]').map((t) => t.text()))
  })

  it('keeps small values readable in the table', () => {
    expect(line([0.001, 0.004, 0.002]).findAll('tbody td').map((c) => c.text())).toEqual(['0.001', '0.004', '0.002'])
    expect(formatNumber(-0.0000000000000000001)).toBe('0')
  })

  it('niceTicks keeps steps below 1e-12 apart', () => {
    unique(niceTicks(2e-14, 5e-14).map(String))
  })

  it('draws a very long series without overflowing the stack', () => {
    expect(() => line(Array.from({ length: 200_000 }, (_, i) => i % 9))).not.toThrow()
  }, 60_000)
})

describe('DonutChart values', () => {
  const data = [{ label: 'Sales', value: 30 }, { label: 'Refunds', value: -10 }]

  it('prints the real negative value in the legend', () => {
    const w = mount(DonutChart, { props: { data, label: 'x' } })
    expect(w.findAll('[data-slot="donut-chart-legend-value"]').map((v) => v.text())).toEqual(['30', '-10'])
  })

  it('keeps a data table when the legend is off', () => {
    const w = mount(DonutChart, { props: { data, label: 'x', showLegend: false } })
    expect(w.find('table').text()).toContain('Refunds')
    expect(w.find('table').text()).toContain('-10')
    expect(mount(DonutChart, { props: { data, label: 'x' } }).find('table').exists()).toBe(false)
  })
})

describe('dense UptimeBar', () => {
  it('lets passing checks shrink so outages stay inside the track', () => {
    const w = mount(UptimeBar, { props: { segments: [{ state: 'up' }, { state: 'down' }, { state: 'degraded' }, { state: 'unknown' }], label: 'x' } })
    const [up, down, degraded, unknown] = w.findAll('[data-slot="uptime-bar-segment"]').map((s) => s.classes())
    expect(up).toContain('min-w-0')
    expect(unknown).toContain('min-w-0')
    expect(down).toContain('min-w-px')
    expect(degraded).toContain('min-w-px')
  })
})
