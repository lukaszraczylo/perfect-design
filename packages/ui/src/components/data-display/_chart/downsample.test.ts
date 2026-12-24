import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import LineChart from '../LineChart/LineChart.vue'
import ScatterChart from '../ScatterChart/ScatterChart.vue'
import { sampleIndices } from './downsample'

const wave = Array.from({ length: 1000 }, (_, i) => (i === 137 ? 999 : i === 700 ? -999 : i % 7))

describe('sampleIndices', () => {
  it('keeps the ends and the extremes within the cap, in order', () => {
    const out = sampleIndices(wave, 50)
    expect(out.length).toBeLessThanOrEqual(50)
    expect(out).toEqual([...out].sort((a, b) => a - b))
    for (const i of [0, 137, 700, 999]) expect(out).toContain(i)
  })

  it('keeps a gap so a line still breaks', () => {
    const data = wave.map((v, i) => (i > 400 && i < 420 ? null : v))
    const out = sampleIndices(data, 60)
    expect(out.length).toBeLessThanOrEqual(60)
    expect(out.some((i) => data[i] === null)).toBe(true)
  })

  it.each([undefined, 0, 1, Number.NaN, -5, 1000, 5000])('returns every index for %s', (max) => {
    expect(sampleIndices(wave, max as number)).toHaveLength(1000)
  })

  it('honours a tiny cap', () => {
    expect(sampleIndices(wave, 3).length).toBeLessThanOrEqual(3)
  })
})

describe('maxPoints', () => {
  const props = { labels: wave.map((_, i) => String(i)), series: [{ name: 'S', data: wave }], label: 'x', showDots: true }

  it('LineChart draws at most maxPoints per series and keeps the summary over all data', () => {
    const w = mount(LineChart, { props: { ...props, maxPoints: 40 } })
    expect(w.findAll('[data-slot="line-chart-dot"]').length).toBeLessThanOrEqual(40)
    expect(w.findAll('[data-slot="line-chart-dot"] title').map((t) => t.text())).toContain('137, S: 999')
  })

  it('LineChart shares the sampled points across a stacked chart', () => {
    const w = mount(LineChart, { props: { ...props, series: [{ name: 'A', data: wave }, { name: 'B', data: wave }], area: true, stacked: true, maxPoints: 40 } })
    const counts = [0, 1].map((i) => w.findAll(`[data-series="${i}"] [data-slot="line-chart-dot"]`).length)
    expect(counts[0]).toBe(counts[1])
    expect(counts[0]).toBeLessThanOrEqual(40)
  })

  it('ScatterChart draws at most maxPoints and keeps outliers', () => {
    const points = wave.map((y, x) => ({ x, y }))
    const w = mount(ScatterChart, { props: { points, label: 'x', maxPoints: 100, showValues: true } })
    expect(w.findAll('[data-slot="scatter-chart-point"]').length).toBeLessThanOrEqual(100)
    expect(w.findAll('[data-slot="scatter-chart-point"] title').map((t) => t.text()).join('|')).toContain('x 137, y 999')
    expect(w.find('[data-slot="scatter-chart-summary"]').text()).toContain('1,000 points'.replace(',', ''))
  })

  it('draws every point without maxPoints', () => {
    expect(mount(ScatterChart, { props: { points: wave.map((y, x) => ({ x, y })), label: 'x' } }).findAll('[data-slot="scatter-chart-point"]')).toHaveLength(1000)
  })
})

describe('sampleIndices with positions', () => {
  it('buckets by position, so a sparse stretch keeps its points', () => {
    // 100 samples in the first second, then one every hour
    const at = [...Array.from({ length: 100 }, (_, i) => i * 10), ...Array.from({ length: 10 }, (_, i) => (i + 1) * 3_600_000)]
    const values = at.map((_, i) => i % 7)
    const kept = sampleIndices(values, 12, at)
    expect(kept.length).toBeLessThanOrEqual(12)
    expect(kept[0]).toBe(0)
    expect(kept.at(-1)).toBe(109)
    expect(kept.filter((i) => i >= 100).length).toBeGreaterThan(kept.filter((i) => i < 100).length)
    expect([...kept].sort((a, b) => a - b)).toEqual(kept)
  })
  it('falls back to index buckets on a zero span', () => {
    const values = [1, 2, 3, 4, 5, 6, 7, 8]
    expect(sampleIndices(values, 4, values.map(() => 5))).toEqual(sampleIndices(values, 4))
  })
})
