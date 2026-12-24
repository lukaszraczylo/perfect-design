import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import { ChatThread } from './index'

const list = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => ({ id: from + i, at: '2026-03-04T10:00:00Z' }))
const make = (props: Record<string, unknown> = {}) =>
  mount(ChatThread as never, {
    props: { label: 'Sample thread', messages: list(1, 10), itemKey: 'id', itemDate: 'at', now: '2026-03-04T12:00:00Z', ...props } as never,
    slots: { message: (p: { message: { id: number } }) => h('p', `m${p.message.id}`) } as never,
    attachTo: document.body,
  })
type Thread = ReturnType<typeof make>
const shown = (w: Thread) => w.findAll('[data-slot="chat-thread-item"]').map((i) => Number(i.text().slice(1)))
const olderButton = (w: Thread) => w.find('[data-slot="chat-thread-older"] button')
/** jsdom has no layout: give the log a scroll position. */
function scroll(w: Thread, top: number, height = 1000) {
  const log = w.find('[data-slot="chat-thread-log"]')
  Object.defineProperties(log.element, { scrollHeight: { value: height, configurable: true }, clientHeight: { value: 200, configurable: true } })
  log.element.scrollTop = top
  return log.trigger('scroll')
}

afterEach(() => {
  document.documentElement.removeAttribute('dir')
  document.body.innerHTML = ''
})

describe('ChatThread windowSize', () => {
  it('renders every message by default and for invalid values', () => {
    expect(shown(make())).toHaveLength(10)
    expect(shown(make({ windowSize: 0 }))).toHaveLength(10)
  })
  it('renders the latest messages and a control for the rest', () => {
    const w = make({ windowSize: 4 })
    expect(shown(w)).toEqual([7, 8, 9, 10])
    expect(olderButton(w).text()).toBe('Load older messages')
    expect(w.find('[data-slot="chat-thread-day"]').exists()).toBe(true)
  })
  it('reveals one window at a time without asking the app, then asks it', async () => {
    const w = make({ windowSize: 4, canLoadOlder: true })
    await olderButton(w).trigger('click')
    expect(shown(w)).toEqual([3, 4, 5, 6, 7, 8, 9, 10])
    await olderButton(w).trigger('click')
    expect(shown(w)).toHaveLength(10)
    expect(w.emitted('load-older')).toBeUndefined()
    await olderButton(w).trigger('click')
    expect(w.emitted('load-older')).toHaveLength(1)
    await w.setProps({ messages: list(-1, 10) } as never)
    expect(shown(w)[0]).toBe(-1)
  })
  it('reveals older messages when the reader reaches the top', async () => {
    const w = make({ windowSize: 4 })
    await scroll(w, 0)
    expect(shown(w)).toHaveLength(8)
  })
  it('keeps the first message while the reader is scrolled up and trims again at the bottom', async () => {
    const w = make({ windowSize: 4 })
    await scroll(w, 300)
    await w.setProps({ messages: list(1, 12) } as never)
    expect(shown(w)).toEqual([7, 8, 9, 10, 11, 12])
    await scroll(w, 800)
    await nextTick()
    expect(shown(w)).toEqual([9, 10, 11, 12])
  })
  it('keeps the scroll position when older messages are revealed', async () => {
    const w = make({ windowSize: 4 })
    Object.defineProperty(HTMLElement.prototype, 'offsetTop', {
      configurable: true,
      get(this: HTMLElement) {
        const items = [...(this.parentElement?.querySelectorAll(':scope > [data-slot="chat-thread-item"]') ?? [])]
        return items.indexOf(this) * 50
      },
    })
    await scroll(w, 0)
    await nextTick()
    expect(w.find('[data-slot="chat-thread-log"]').element.scrollTop).toBe(200)
    delete (HTMLElement.prototype as { offsetTop?: unknown }).offsetTop
  })
})
