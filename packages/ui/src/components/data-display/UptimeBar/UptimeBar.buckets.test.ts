import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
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

describe('UptimeBar narrower than its failures', () => {
  let resize: (width: number) => Promise<void>
  beforeEach(() => {
    let cb: ResizeObserverCallback = () => {}
    vi.stubGlobal('ResizeObserver', class { constructor(fn: ResizeObserverCallback) { cb = fn } observe() {} unobserve() {} disconnect() {} })
    resize = async (width) => {
      await nextTick()
      cb([{ contentRect: { width } } as ResizeObserverEntry], {} as ResizeObserver)
      await nextTick()
    }
  })
  afterEach(() => vi.unstubAllGlobals())
  const bar = (n: number, state: 'up' | 'down', maxSegments?: number) => {
    const list = Array.from({ length: n }, (_, i) => ({ state: i === n - 1 ? ('degraded' as const) : state, label: `Check ${i + 1}` }))
    return mount(UptimeBar, { props: { segments: list, label: 'x', maxSegments } })
  }
  const drawnOf = (w: ReturnType<typeof bar>) => w.findAll('[data-slot="uptime-bar-segment"]')
  /** Each failure needs 1px and each gap 1px. */
  const needed = (w: ReturnType<typeof bar>) => drawnOf(w).length + (w.find('.gap-px').exists() ? drawnOf(w).length - 1 : 0)

  it.each([60, 101, 102, 150, 320, 640])('fits 1000 failures in %ipx', async (width) => {
    const w = bar(1000, 'down')
    await resize(width)
    expect(needed(w)).toBeLessThanOrEqual(width)
    expect(drawnOf(w).length).toBeGreaterThan(width / 3)
    expect(w.find('[role=img]').attributes('aria-label')).toMatch(/1,?000 checks/)
  })
  it('fits 90 failures with gaps in 120px, and a maxSegments above the width', async () => {
    const few = bar(90, 'down')
    await resize(120)
    expect(needed(few)).toBeLessThanOrEqual(120)
    const capped = bar(1000, 'down', 500)
    await resize(320)
    expect(needed(capped)).toBeLessThanOrEqual(320)
  })
  it('keeps every segment while the failures fit, and follows a resize', async () => {
    const calm = bar(1000, 'up')
    await resize(320)
    expect(drawnOf(calm)).toHaveLength(1000)
    const w = bar(400, 'down')
    await resize(320)
    expect(drawnOf(w).length).toBeLessThan(400)
    await resize(800)
    expect(drawnOf(w)).toHaveLength(400)
  })
})
