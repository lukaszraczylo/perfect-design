import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import Treemap from '../Treemap/Treemap.vue'
import NetworkGraph from '../NetworkGraph/NetworkGraph.vue'
import ScatterChart from '../ScatterChart/ScatterChart.vue'
import Sparkline from '../Sparkline/Sparkline.vue'
import KpiTile from '../KpiTile/KpiTile.vue'
import Leaderboard from '../Leaderboard/Leaderboard.vue'

describe('ScatterChart with very long series', () => {
  it('draws a trend over 150 000 points', () => {
    const points = Array.from({ length: 150_000 }, (_, i) => ({ x: i, y: i % 10 }))
    const w = mount(ScatterChart, { props: { points, trend: true, maxPoints: 200, label: 'Sample' } })
    expect(w.find('[data-slot="scatter-chart-trend"]').exists()).toBe(true)
  })

  it('keeps the newest rows of the data table with tableRows="last"', () => {
    const points = Array.from({ length: 500 }, (_, i) => ({ x: i, y: i, label: `p${i}` }))
    const rows = (tableRows?: 'last') => mount(ScatterChart, { props: { points, tableRows, label: 'Sample' } }).findAll('tbody th').map((c) => c.text())
    expect(rows().at(-1)).toBe('p199')
    expect(rows('last').at(-1)).toBe('p499')
  })
})

describe('Sparkline maxPoints', () => {
  const data = Array.from({ length: 1000 }, (_, i) => (i === 500 ? 999 : i % 5))
  const vertices = (w: ReturnType<typeof mount>) => w.find('[data-slot="sparkline-line"]').attributes('d')!.match(/[ML]/g)!.length

  it('caps the drawn path and summarises every value', () => {
    const w = mount(Sparkline, { props: { data, maxPoints: 50, label: 'Sample' } })
    expect(vertices(w)).toBeLessThanOrEqual(50)
    expect(mount(Sparkline, { props: { data, maxPoints: 50 } }).attributes('aria-label')).toContain('999')
    expect(vertices(mount(Sparkline, { props: { data, label: 'Sample' } }))).toBe(1000)
  })

  it('caps bars too', () => {
    const w = mount(Sparkline, { props: { data, variant: 'bar', maxPoints: 20, label: 'Sample' } })
    expect(w.find('[data-slot="sparkline-bars"]').attributes('d')!.match(/Z/g)!.length).toBeLessThanOrEqual(20)
  })
})

describe('progress and rank bars in forced colours', () => {
  it('KpiTile keeps the fill and outlines the track', () => {
    const w = mount(KpiTile, { props: { label: 'Sample', value: 4, progress: 40 } })
    expect(w.find('[data-slot="kpi-tile-progress"]').classes()).toContain('forced-colors:border-[CanvasText]')
    expect(w.find('[data-slot="kpi-tile-progress-bar"]').classes()).toContain('forced-colors:forced-color-adjust-none')
  })

  it.each(['list', 'table', 'podium'] as const)('Leaderboard %s does the same', (variant) => {
    const w = mount(Leaderboard, { props: { variant, bars: true, label: 'Sample', entries: [{ id: 'a', label: 'a', value: 3 }, { id: 'b', label: 'b', value: 2 }] } })
    const bar = w.find('[data-slot="leaderboard-bar"]')
    expect(bar.classes()).toContain('forced-colors:border-[CanvasText]')
    expect(bar.find('span').classes()).toContain('forced-colors:forced-color-adjust-none')
  })
})

describe('Treemap drill-down', () => {
  const data = [{ label: 'Media', children: [{ label: 'Images', value: 30 }, { label: 'Video', value: 50 }] }, { label: 'Logs', value: 12 }]
  const tiles = (w: ReturnType<typeof mount>) => w.findAll('[data-slot="treemap-cell"]')
  const names = (w: ReturnType<typeof mount>) => tiles(w).map((t) => t.attributes('aria-label')!.split(':')[0])

  it('is off by default', async () => {
    const w = mount(Treemap, { props: { data, label: 'Sample' } })
    await tiles(w)[0]!.trigger('click')
    expect(tiles(w)).toHaveLength(3)
    expect(tiles(w)[0]!.attributes('role')).toBe('img')
  })

  it('opens the top group of a tile and goes back with the breadcrumb and Escape', async () => {
    document.documentElement.dir = 'rtl'
    const w = mount(Treemap, { props: { data, label: 'Sample', drilldown: true }, attachTo: document.body })
    expect(tiles(w)[0]!.attributes('role')).toBe('button')
    ;(tiles(w)[0]!.element as SVGElement).focus()
    await tiles(w)[0]!.trigger('keydown', { key: 'Enter' })
    await nextTick()
    expect(w.emitted('update:path')!.at(-1)).toEqual([['Media']])
    expect(names(w)).toEqual(['Video', 'Images'])
    expect(document.activeElement).toBe(tiles(w)[0]!.element)
    await w.find('[data-slot="treemap-crumb"]').trigger('click')
    expect(w.find('[data-slot="treemap-breadcrumb"]').exists()).toBe(false)
    await tiles(w)[0]!.trigger('click')
    await w.find('[data-slot="treemap-svg"]').trigger('keydown', { key: 'Escape' })
    expect(tiles(w)).toHaveLength(3)
    document.documentElement.removeAttribute('dir')
    w.unmount()
  })

  it('keeps the part of a controlled path that exists and leaves a plain leaf alone', async () => {
    const w = mount(Treemap, { props: { data, label: 'Sample', drilldown: true, path: ['Media', 'Gone'] } })
    expect(tiles(w)).toHaveLength(2)
    await w.setProps({ path: [] })
    const logs = tiles(w).find((t) => t.attributes('aria-label')!.startsWith('Logs'))!
    expect(logs.attributes('role')).toBe('img')
  })
})

describe('NetworkGraph zoom', () => {
  const props = { nodes: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], edges: [{ from: 'a', to: 'b' }], label: 'Sample' }

  it('adds nothing unless asked for', () => {
    const w = mount(NetworkGraph, { props })
    expect(w.find('[data-slot="network-graph-zoom"]').exists()).toBe(false)
    expect(w.find('[data-slot="network-graph-viewport"]').exists()).toBe(false)
  })

  it('zooms with buttons and keys and resets, on a right-to-left page too', async () => {
    document.documentElement.dir = 'rtl'
    const w = mount(NetworkGraph, { props: { ...props, zoomable: true }, attachTo: document.body })
    const svg = () => w.find('[data-slot="network-graph-svg"]').attributes('style')
    const region = w.find('[data-slot="network-graph-viewport"]')
    expect(region.attributes('dir')).toBe('ltr')
    expect(region.attributes('aria-label')).toBe('Sample, zoomable graph')
    await region.trigger('keydown', { key: '+' })
    expect(svg()).toContain('125%')
    await w.find('[aria-label="Zoom in"]').trigger('click')
    expect(w.find('[data-slot="network-graph-zoom-level"]').text()).toBe('156%')
    await region.trigger('keydown', { key: '0' })
    expect(svg()).toContain('100%')
    document.documentElement.removeAttribute('dir')
    w.unmount()
  })
})

describe('right-to-left page', () => {
  it.each([
    ['Sparkline', () => mount(Sparkline, { props: { data: [1, 5, 2], maxPoints: 2, label: 'Sample' }, attachTo: document.body })],
    ['KpiTile', () => mount(KpiTile, { props: { label: 'Sample', value: 4, progress: 40 }, attachTo: document.body })],
    ['Leaderboard', () => mount(Leaderboard, { props: { bars: true, label: 'Sample', entries: [{ id: 'a', label: 'a', value: 3 }] }, attachTo: document.body })],
  ])('%s renders the same markup', (_name, make) => {
    const ltr = make()
    const before = ltr.html()
    ltr.unmount()
    document.documentElement.dir = 'rtl'
    const rtl = make()
    expect(rtl.html()).toBe(before)
    rtl.unmount()
    document.documentElement.removeAttribute('dir')
  })
})
