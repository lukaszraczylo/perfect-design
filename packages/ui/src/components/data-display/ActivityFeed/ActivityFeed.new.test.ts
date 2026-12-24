import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { ActivityFeed } from './index'

const at = (id: string) => ({ id, action: `ran ${id}`, time: '2026-03-04T10:00:00Z' })
const make = (props: Record<string, unknown> = {}) =>
  mount(ActivityFeed as never, { props: { label: 'Sample activity', events: [at('a'), at('b')], now: '2026-03-04T12:00:00Z', ...props } as never, attachTo: document.body })
const rows = (w: ReturnType<typeof make>) => w.findAll('[data-slot="activity-feed-item"]')
const control = (w: ReturnType<typeof make>) => w.find('[data-slot="activity-feed-new"]')
const status = (w: ReturnType<typeof make>) => w.find('[data-slot="activity-feed-status"]').text()

afterEach(() => {
  document.documentElement.removeAttribute('dir')
  document.body.innerHTML = ''
})

describe('ActivityFeed announceNew', () => {
  it('shows prepended events at once by default', async () => {
    const w = make()
    await w.setProps({ events: [at('c'), at('a'), at('b')] } as never)
    expect(rows(w)).toHaveLength(3)
    expect(control(w).exists()).toBe(false)
  })
  it('holds prepended events behind a control and announces them', async () => {
    const w = make({ holdNew: true })
    await w.setProps({ events: [at('c'), at('a'), at('b')] } as never)
    expect(rows(w)).toHaveLength(2)
    expect(control(w).text()).toBe('1 new event')
    expect(status(w)).toBe('1 new event')
    await w.setProps({ events: [at('d'), at('c'), at('a'), at('b')] } as never)
    expect(control(w).text()).toBe('2 new events')
  })
  it('shows the held events, emits the count and moves focus to the first one', async () => {
    const w = make({ holdNew: true })
    await w.setProps({ events: [at('c'), at('a'), at('b')] } as never)
    await control(w).trigger('click')
    await nextTick()
    expect(rows(w)).toHaveLength(3)
    expect(control(w).exists()).toBe(false)
    expect(w.emitted('show-new')).toEqual([[1]])
    expect(document.activeElement).toBe(rows(w)[0].element)
  })
  it('does not hold appended events, a replaced list or the first events', async () => {
    const w = make({ holdNew: true })
    await w.setProps({ events: [at('a'), at('b'), at('z')] } as never)
    expect(rows(w)).toHaveLength(3)
    await w.setProps({ events: [at('x'), at('y')] } as never)
    expect(rows(w)).toHaveLength(2)
    await w.setProps({ events: [] } as never)
    await w.setProps({ events: [at('q')] } as never)
    expect(rows(w)).toHaveLength(1)
    expect(control(w).exists()).toBe(false)
  })
  it('releases held events when the option is turned off', async () => {
    const w = make({ holdNew: true })
    await w.setProps({ events: [at('c'), at('a'), at('b')] } as never)
    await w.setProps({ holdNew: false } as never)
    expect(rows(w)).toHaveLength(3)
  })
  it('translates the control', async () => {
    const w = make({ holdNew: true, labels: { newEvents: '{count} neu', newEventsOne: '{count} neues Ereignis' } })
    await w.setProps({ events: [at('c'), at('a'), at('b')] } as never)
    expect(control(w).text()).toBe('1 neues Ereignis')
  })
  it('keeps focus on the load more button while loading', async () => {
    const w = make({ hasMore: true })
    const button = w.find<HTMLButtonElement>('[data-slot="activity-feed-load-more"]')
    button.element.focus()
    await w.setProps({ loading: true } as never)
    expect(button.element.disabled).toBe(false)
    expect(button.attributes('aria-disabled')).toBe('true')
  })
})
