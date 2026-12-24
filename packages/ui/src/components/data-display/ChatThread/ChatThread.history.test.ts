import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import { ConfigProvider } from '../../layout/ConfigProvider'
import { ChatThread } from './index'

const ids = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => ({ id: from + i }))
const proto = HTMLElement.prototype
const tops = new WeakMap<Element, number>()
const saved: Record<string, PropertyDescriptor | undefined> = {}
const mounted: VueWrapper[] = []

beforeEach(() => {
  for (const k of ['offsetTop', 'scrollTop', 'scrollHeight', 'clientHeight']) saved[k] = Object.getOwnPropertyDescriptor(proto, k)
  Object.defineProperty(proto, 'offsetTop', { configurable: true, get(this: HTMLElement) { return Array.from(this.parentElement?.children ?? []).indexOf(this) * 100 } })
  Object.defineProperty(proto, 'scrollHeight', { configurable: true, get: () => 5000 })
  Object.defineProperty(proto, 'clientHeight', { configurable: true, get: () => 200 })
  Object.defineProperty(proto, 'scrollTop', { configurable: true, get(this: Element) { return tops.get(this) ?? 0 }, set(this: Element, v: number) { tops.set(this, v) } })
})
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  for (const [k, d] of Object.entries(saved)) {
    if (d) Object.defineProperty(proto, k, d)
    else delete (proto as unknown as Record<string, unknown>)[k]
  }
  vi.useRealTimers()
  document.body.innerHTML = ''
})

function mk(props: Record<string, unknown> = {}) {
  const w = mount(ChatThread as never, {
    props: { label: 'Log', itemKey: 'id', messages: ids(3, 5), ...props } as never,
    slots: { message: (p: { message: { id: number } }) => h('p', String(p.message.id)) } as never,
    attachTo: document.body,
  }) as VueWrapper
  mounted.push(w)
  return w
}
const log = (w: VueWrapper) => w.find('[data-slot="chat-thread-log"]').element as HTMLElement
async function readAt(w: VueWrapper, top: number) {
  log(w).scrollTop = top
  await w.find('[data-slot="chat-thread-log"]').trigger('scroll')
}
const dividerBefore = (w: VueWrapper) => w.find('[data-slot="chat-thread-unread"]').element.nextElementSibling?.textContent

describe('ChatThread place keeping', () => {
  it('holds the place when older and new messages arrive together', async () => {
    const w = mk()
    await readAt(w, 0)
    await w.setProps({ messages: ids(1, 6) })
    expect(log(w).scrollTop).toBe(200)
  })

  it('holds the place in default-slot mode', async () => {
    const rows = (list: { id: number }[]) => () => list.map((m) => h('p', { key: m.id }, String(m.id)))
    const w = mount(ChatThread as never, { props: { label: 'Log' } as never, slots: { default: rows(ids(3, 5)) } as never, attachTo: document.body }) as VueWrapper
    mounted.push(w)
    await readAt(w, 0)
    const list = ids(1, 5)
    ;(w.vm.$.slots as Record<string, unknown>).default = rows(list)
    w.vm.$.proxy!.$forceUpdate()
    await nextTick()
    expect(log(w).scrollTop).toBe(200)
  })

  it('announces and counts the first message of an empty thread', async () => {
    vi.useFakeTimers()
    const w = mk({ messages: [] })
    await w.setProps({ messages: ids(1, 1) })
    vi.advanceTimersByTime(1100)
    await nextTick()
    expect(w.find('[data-slot="chat-thread-status"]').text()).toBe('1 new message')
  })

  it('keeps the load-older button focusable while loading', async () => {
    const w = mk({ canLoadOlder: true })
    const button = w.find('[data-slot="chat-thread-older"] button').element as HTMLButtonElement
    button.focus()
    await w.setProps({ loadingOlder: true })
    expect(button.disabled).toBe(false)
    expect(document.activeElement).toBe(button)
  })

  it('moves focus to the log when the load-older control goes away', async () => {
    const w = mk({ canLoadOlder: true })
    ;(w.find('[data-slot="chat-thread-older"] button').element as HTMLElement).focus()
    await w.setProps({ canLoadOlder: false })
    expect(document.activeElement).toBe(log(w))
  })
})

describe('ChatThread unread divider', () => {
  it('is off by default', async () => {
    const w = mk()
    await readAt(w, 0)
    await w.setProps({ messages: ids(3, 7) })
    expect(w.find('[data-slot="chat-thread-unread"]').exists()).toBe(false)
  })

  it('marks the first message that arrived while scrolled up and keeps it there', async () => {
    const w = mk({ unreadDivider: true })
    await readAt(w, 0)
    await w.setProps({ messages: ids(3, 6) })
    await w.setProps({ messages: ids(3, 7) })
    expect(w.find('[data-slot="chat-thread-unread"]').text()).toBe('New messages')
    expect(dividerBefore(w)).toBe('6')
    await readAt(w, 4800)
    expect(dividerBefore(w)).toBe('6')
    await w.setProps({ messages: ids(3, 8) })
    expect(w.find('[data-slot="chat-thread-unread"]').exists()).toBe(false)
  })

  it('unreadFrom places it, and the provider translates it', () => {
    const w = mount(ConfigProvider, {
      props: { labels: { 'chatThread.newDivider': 'Neu', 'chatThread.empty': 'Leer' } },
      slots: { default: () => h(ChatThread as never, { label: 'Log', messages: ids(1, 3), itemKey: 'id', unreadFrom: 2 } as never, { message: (p: { message: { id: number } }) => h('p', String(p.message.id)) }) },
    })
    mounted.push(w)
    expect(w.find('[data-slot="chat-thread-unread"]').text()).toBe('Neu')
    expect(w.find('[data-slot="chat-thread-unread"]').element.nextElementSibling?.textContent).toBe('2')
  })
})
