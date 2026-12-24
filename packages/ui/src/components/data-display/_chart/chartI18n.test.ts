import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { h, type Component } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import BarChart from '../BarChart/BarChart.vue'
import BulletChart from '../BulletChart/BulletChart.vue'
import CalendarHeatmap from '../CalendarHeatmap/CalendarHeatmap.vue'
import DonutChart from '../DonutChart/DonutChart.vue'
import FunnelChart from '../FunnelChart/FunnelChart.vue'
import Gauge from '../Gauge/Gauge.vue'
import Heatmap from '../Heatmap/Heatmap.vue'
import LineChart from '../LineChart/LineChart.vue'
import RadarChart from '../RadarChart/RadarChart.vue'
import Sankey from '../Sankey/Sankey.vue'
import ScatterChart from '../ScatterChart/ScatterChart.vue'
import Sparkline from '../Sparkline/Sparkline.vue'
import StatBar from '../StatBar/StatBar.vue'
import Treemap from '../Treemap/Treemap.vue'
import UptimeBar from '../UptimeBar/UptimeBar.vue'
import WaterfallChart from '../WaterfallChart/WaterfallChart.vue'

const under = (component: Component, props: Record<string, unknown>, config: Record<string, unknown>) =>
  mount(ConfigProvider, { props: config, slots: { default: () => h(component, props) } })

const series = { labels: ['a', 'b'], series: [{ name: 'S', data: [1.5, 2000.5] }], label: 'x' }
const flows = [{ source: 'a', target: 'b', value: 2000.5 }]
const svgCases: [string, Component, Record<string, unknown>][] = [
  ['BarChart', BarChart, series],
  ['LineChart', LineChart, series],
  ['ScatterChart', ScatterChart, { points: [{ x: 1, y: 2 }], label: 'x' }],
  ['RadarChart', RadarChart, { axes: ['a', 'b', 'c'], series: [{ name: 'S', data: [1, 2, 3] }], label: 'x' }],
  ['FunnelChart', FunnelChart, { stages: [{ label: 'a', value: 3 }], label: 'x' }],
  ['WaterfallChart', WaterfallChart, { items: [{ label: 'a', value: 3 }], label: 'x' }],
  ['Sankey', Sankey, { links: flows, label: 'x' }],
  ['Treemap', Treemap, { data: [{ label: 'a', value: 1 }], label: 'x' }],
  ['CalendarHeatmap', CalendarHeatmap, { data: [{ date: '2025-03-05', value: 1.5 }], label: 'x' }],
  ['BulletChart', BulletChart, { bullets: [{ label: 'a', value: 3 }], label: 'x' }],
]

describe('charts under right to left pages', () => {
  it.each(svgCases)('%s draws its svg left to right', (_name, component, props) => {
    const w = mount(component, { props })
    const svg = w.find('svg[data-slot$="-svg"]')
    expect(svg.classes()).toContain('[direction:ltr]')
  })

  it('isolates right to left label text inside the left to right drawing', () => {
    const w = mount(BarChart, { props: { labels: ['שלום (1)'], series: [{ name: 'S', data: [1] }], label: 'x' } })
    expect(w.find('[data-slot="bar-chart-category"]').element.textContent).toContain('\u2068שלום (1)\u2069')
  })
})

describe('charts and the ConfigProvider', () => {
  const de = { locale: 'de-DE' }

  it('formats numbers with the provider locale', () => {
    expect(under(BarChart, series, de).find('table').text()).toContain('2.000,5')
    expect(under(LineChart, series, de).find('table').text()).toContain('2.000,5')
    expect(under(Sankey, { links: flows, label: 'x' }, de).find('table').text()).toContain('2.000,5')
    expect(under(DonutChart, { data: [{ label: 'a', value: 2000.5 }], label: 'x' }, de).text()).toContain('2.000,5')
    expect(under(StatBar, { label: 'x', value: 1, max: 3, markers: [{ value: 1.5, label: 'limit' }] }, de).text()).toContain('limit 1,5')
    expect(under(Gauge, { value: 1.5, label: 'x' }, de).text()).toContain('1,5')
    expect(under(Sparkline, { data: [1.5, 2], label: undefined, 'aria-label': undefined }, de).attributes('aria-label') ?? under(Sparkline, { data: [1.5, 2] }, de).find('svg').attributes('aria-label')).toContain('1,5')
  })

  it('formats heatmap days with the provider locale', () => {
    const w = under(CalendarHeatmap, { data: [{ date: '2025-03-05', value: 1.5 }], label: 'x' }, de)
    const title = w.find('[data-date="2025-03-05"] title').text()
    expect(title).toContain('März')
    expect(title).toContain('1,5')
    expect(w.find('table').text()).toContain('März 2025')
  })

  it('keeps the English output without a provider', () => {
    const w = mount(CalendarHeatmap, { props: { data: [{ date: '2025-03-05', value: 1.5 }], label: 'x' } })
    expect(w.find('[data-date="2025-03-05"] title').text()).toBe('Wed 5 Mar 2025: 1.5')
    expect(mount(LineChart, { props: { labels: Array.from({ length: 1200 }, (_, i) => String(i)), series: [{ name: 'S', data: Array(1200).fill(1) }] } }).find('svg').attributes('aria-label')).toContain('1200 points per series')
  })

  it('lets the locale and formatOptions props win', () => {
    const w = under(BarChart, { ...series, locale: 'en-US', formatOptions: { style: 'currency', currency: 'USD' } }, de)
    expect(w.find('table').text()).toContain('$2,000.50')
  })

  it('translates built-in text through chart.* labels, with plural forms', () => {
    const config = { labels: { 'chart.barChart': 'Balken', 'chart.categoriesOne': '{count} Kategorie', 'chart.categories': '{count} Kategorien', 'chart.category': 'Rubrik' } }
    const w = under(BarChart, { labels: ['a'], series: [{ name: 'S', data: [1] }] }, config)
    expect(w.find('svg').attributes('aria-label')).toMatch(/^Balken: 1 Kategorie, /)
    expect(w.find('thead th').text()).toBe('Rubrik')
  })

  it.each<[string, Component, Record<string, unknown>, string]>([
    ['ScatterChart', ScatterChart, { points: [], label: 'x' }, 'noData'],
    ['UptimeBar', UptimeBar, { segments: [], label: 'x' }, 'noChecks'],
    ['Heatmap', Heatmap, { values: [], label: 'x' }, 'noData'],
    ['Treemap', Treemap, { data: [], label: 'x' }, 'noData'],
  ])('%s translates its empty text', (_name, component, props, key) => {
    expect(under(component, props, { labels: { [`chart.${key}`]: 'Keine Daten' } }).text()).toContain('Keine Daten')
  })

  it('translates UptimeBar states with plural forms', () => {
    const w = under(UptimeBar, { segments: [{ state: 'up' }, { state: 'down' }], label: 'x' }, { labels: { 'chart.checks': '{count} Prüfungen', 'chart.up': 'ok' } })
    expect(w.find('[role="img"]').attributes('aria-label')).toBe('x: 2 Prüfungen: 1 ok, 1 down')
  })

  it('a labels prop wins over the provider', () => {
    const w = under(Sankey, { links: flows, label: 'x', labels: { from: 'Von' } }, { labels: { 'chart.from': 'De', 'chart.to': 'Nach' } })
    expect(w.findAll('thead th').map((c) => c.text()).slice(0, 2)).toEqual(['Von', 'Nach'])
  })

  it('BarChart, LineChart and Treemap take chartLabels, since `labels` is taken', () => {
    expect(mount(BarChart, { props: { ...series, chartLabels: { category: 'Rubrik' } } }).find('thead th').text()).toBe('Rubrik')
    expect(mount(LineChart, { props: { ...series, chartLabels: { category: 'Rubrik' } } }).find('thead th').text()).toBe('Rubrik')
    expect(mount(Treemap, { props: { data: [{ label: 'a', value: 1 }], label: 'x', chartLabels: { item: 'Posten' } } }).find('thead th').text()).toBe('Posten')
  })
})
