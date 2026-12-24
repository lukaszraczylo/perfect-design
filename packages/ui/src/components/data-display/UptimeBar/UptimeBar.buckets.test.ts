import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import UptimeBar from './UptimeBar.vue'

const states = ['up', 'up', 'up', 'down', 'up', 'degraded', 'unknown', 'up', 'up', 'up'] as const
const segments = states.map((state, i) => ({ state, label: `c${i}` }))
const mk = (maxSegments?: number) => mount(UptimeBar, { props: { segments, label: 'x', maxSegments } })
const drawn = (w: ReturnType<typeof mk>) => w.findAll('[data-slot="uptime-bar-segment"]')

describe('UptimeBar maxSegments', () => {
  it('merges neighbours and keeps the worst state of each group', () => {
    const w = mk(5)
    expect(drawn(w).map((s) => s.attributes('data-state'))).toEqual(['up', 'down', 'degraded', 'unknown', 'up'])
    expect(drawn(w)[1]!.attributes('title')).toBe('c3: down (worst of 2 checks)')
  })

  it('keeps the summary on every check', () => {
    expect(mk(5).find('[data-slot="uptime-bar-summary"]').text()).toBe(mk().find('[data-slot="uptime-bar-summary"]').text())
  })

  it.each([undefined, 0, -1, Number.NaN, 10, 500])('draws every check for %s', (max) => {
    expect(drawn(mk(max))).toHaveLength(10)
  })
})
