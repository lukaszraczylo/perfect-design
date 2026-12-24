import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Heatmap from '../Heatmap/Heatmap.vue'
import StatBar from '../StatBar/StatBar.vue'
import UptimeBar from '../UptimeBar/UptimeBar.vue'

const KEEP = 'forced-colors:forced-color-adjust-none'
const OUTLINE = 'forced-colors:border-[CanvasText]'

describe('background-only data marks in forced colours', () => {
  it('keeps Heatmap cells and legend swatches', () => {
    const w = mount(Heatmap, { props: { values: [[0, 1]], label: 'x' } })
    for (const el of [...w.findAll('[data-slot="heatmap-swatch"]'), ...w.findAll('[data-slot="heatmap-legend-swatch"]')]) {
      expect(el.classes()).toEqual(expect.arrayContaining([KEEP, OUTLINE]))
    }
  })

  it('keeps UptimeBar segments and tells degraded and down apart by height', () => {
    const w = mount(UptimeBar, { props: { segments: [{ state: 'up' }, { state: 'degraded' }, { state: 'down' }], label: 'x' } })
    const [up, degraded, down] = w.findAll('[data-slot="uptime-bar-segment"]')
    for (const s of [up!, degraded!, down!]) expect(s.classes()).toContain(KEEP)
    expect(up!.classes().join(' ')).not.toContain('forced-colors:h-')
    expect(degraded!.classes()).toContain('forced-colors:h-2/3')
    expect(down!.classes()).toContain('forced-colors:h-1/3')
  })

  it('keeps the StatBar track, fill and markers', () => {
    const w = mount(StatBar, { props: { label: 'x', value: 50, markers: [{ value: 80, label: 'limit' }] } })
    expect(w.find('[data-slot="stat-bar-track"]').classes()).toContain(OUTLINE)
    expect(w.find('[data-slot="stat-bar-fill"]').classes()).toContain(KEEP)
    expect(w.find('[data-slot="stat-bar-marker"]').classes()).toContain(KEEP)
  })

  it('places StatBar markers from the start edge in both directions', () => {
    const w = mount(StatBar, { props: { label: 'x', value: 50, markers: [{ value: 80, label: 'limit' }] } })
    const marker = w.find('[data-slot="stat-bar-marker"]')
    expect(marker.attributes('style')).toContain('inset-inline-start: 80%')
    expect(marker.classes()).toEqual(expect.arrayContaining(['-translate-x-(--marker-shift)', 'rtl:translate-x-(--marker-shift)']))
  })
})
