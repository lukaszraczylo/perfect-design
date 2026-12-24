import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import type { Component } from 'vue'
import * as UI from '../../../index'

const series = [{ name: 'S', data: [1, 2] }]
const cartesian = { labels: ['a', 'b'], series, label: 'x' }
const charts: [string, Record<string, unknown>][] = [
  ['BarChart', cartesian],
  ['LineChart', cartesian],
  ['ScatterChart', { points: [{ x: 1, y: 2 }], label: 'x' }],
  ['RadarChart', { axes: ['a', 'b', 'c'], series: [{ name: 'S', data: [1, 2, 3] }], label: 'x' }],
  ['FunnelChart', { stages: [{ label: 'a', value: 2 }, { label: 'b', value: 1 }], label: 'x' }],
  ['WaterfallChart', { items: [{ label: 'a', value: 2 }], label: 'x' }],
  ['DonutChart', { data: [{ label: 'a', value: 2 }], label: 'x' }],
  ['Treemap', { data: [{ label: 'a', value: 2 }], label: 'x' }],
  ['CalendarHeatmap', { data: [{ date: '2025-03-05', value: 1 }], label: 'x' }],
]
const component = (name: string) => (UI as unknown as Record<string, Component>)[name]!

describe('showTable', () => {
  it.each(charts)('%s shows its data table as a named, focusable region only when asked', (name, props) => {
    const off = mount(component(name), { props }).find('[data-slot="chart-data-table"]')
    if (off.exists()) {
      expect(off.classes()).toEqual(['sr-only'])
      expect(off.attributes('tabindex')).toBeUndefined()
    }
    const on = mount(component(name), { props: { ...props, showTable: true } }).find('[data-slot="chart-data-table"]')
    expect(on.classes()).not.toContain('sr-only')
    expect(on.attributes('role')).toBe('region')
    expect(on.attributes('tabindex')).toBe('0')
    expect(on.attributes('aria-label')).toBe(on.find('caption').text())
  })
})

describe('tableRows', () => {
  const long = { labels: Array.from({ length: 250 }, (_, i) => `p${i}`), series: [{ name: 'S', data: Array.from({ length: 250 }, (_, i) => i) }], label: 'x' }

  it.each(['BarChart', 'LineChart'])('%s keeps the first rows by default and the newest with last', (name) => {
    const first = mount(component(name), { props: long }).find('table')
    expect(first.find('tbody th').text()).toBe('p0')
    expect(first.find('caption').text()).toContain('first 200 of 250')
    const last = mount(component(name), { props: { ...long, tableRows: 'last' } }).find('table')
    expect(last.findAll('tbody tr')).toHaveLength(200)
    expect(last.find('tbody th').text()).toBe('p50')
    expect(last.findAll('tbody td').at(-1)!.text()).toBe('249')
    expect(last.find('caption').text()).toContain('last 200 of 250')
  })
})
