import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, onErrorCaptured, ref } from 'vue'
import { configureStrictMode } from '../../../lib/contract'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import { ConversationList } from './index'
import { groupByDate } from './groups'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  configureStrictMode('off')
  vi.useRealTimers()
})

const NOW = '2026-03-20T12:00:00Z'
const items = [
  { id: 'a', title: 'Queue depth', updatedAt: '2026-03-20T09:00:00Z' },
  { id: 'b', title: 'Invoice export', updatedAt: '2026-03-19T09:00:00Z' },
  { id: 'c', title: 'Key rotation', updatedAt: '2026-03-15T09:00:00Z' },
  { id: 'd', title: 'Release notes', updatedAt: '2026-03-01T09:00:00Z' },
  { id: 'e', title: 'Old import', updatedAt: '2025-01-01T09:00:00Z' },
]
const make = (props: Record<string, unknown> = {}, slots: Record<string, string> = {}) => {
  const w = mount(ConversationList, { props: { items, now: NOW, timeZone: 'UTC', ...props }, slots, attachTo: document.body })
  wrapper = w
  return w
}
const rows = (w: VueWrapper) => w.findAll('[data-slot="conversation-list-item-button"]')
const key = (el: Element, name: string, init: KeyboardEventInit = {}) => el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }))
const focused = () => document.activeElement?.textContent?.trim() || document.activeElement?.getAttribute('aria-label')

describe('groupByDate', () => {
  it('buckets by calendar day in the time zone and keeps the item order', () => {
    const groups = groupByDate(items, new Date(NOW), 'UTC')
    expect(groups.map((g) => [g.key, g.items.map((i) => i.id)])).toEqual([
      ['today', ['a']],
      ['yesterday', ['b']],
      ['week', ['c']],
      ['month', ['d']],
      ['older', ['e']],
    ])
  })
  it('puts future dates in today and unreadable dates in older', () => {
    const groups = groupByDate([{ id: 1, title: 'x', updatedAt: '2030-01-01' }, { id: 2, title: 'y', updatedAt: 'nonsense' }], new Date(NOW), 'UTC')
    expect(groups.map((g) => g.key)).toEqual(['today', 'older'])
  })
  it('uses the day of the zone, not of UTC', () => {
    const groups = groupByDate([{ id: 1, title: 'x', updatedAt: '2026-03-19T23:30:00Z' }], new Date(NOW), 'Europe/Warsaw')
    expect(groups[0]!.key).toBe('today')
  })
})

describe('ConversationList', () => {
  it('renders named date groups with lists', async () => {
    const w = make()
    await nextTick()
    expect(w.attributes('data-slot')).toBe('conversation-list')
    expect(w.attributes('role')).toBe('group')
    expect(w.attributes('aria-label')).toBe('Conversations')
    expect(w.findAll('h3').map((h3) => h3.text())).toEqual(['Today', 'Yesterday', 'Previous 7 days', 'Previous 30 days', 'Older'])
    expect(w.find('ul').attributes('aria-labelledby')).toBe(w.find('h3').attributes('id'))
    expect(rows(w).map((r) => r.text())).toEqual(items.map((i) => i.title))
    expect(w.find('[data-slot="conversation-list-actions"]').exists()).toBe(false)
  })

  it('reads the clock after mount without now', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(NOW))
    const w = make({ now: undefined })
    await nextTick()
    expect(w.find('h3').text()).toBe('Today')
  })

  it('selects uncontrolled and marks the current item', async () => {
    const w = make()
    await rows(w)[1]!.trigger('click')
    expect(w.emitted('update:selected')).toEqual([['b']])
    expect(rows(w)[1]!.attributes('aria-current')).toBe('true')
    expect(w.findAll('[aria-current]')).toHaveLength(1)
  })

  it('follows a controlled selection', async () => {
    const w = make({ selected: 'a' })
    await rows(w)[1]!.trigger('click')
    expect(rows(w)[0]!.attributes('aria-current')).toBe('true')
    await w.setProps({ selected: 'b' })
    expect(rows(w)[1]!.attributes('aria-current')).toBe('true')
    expect(rows(w)[1]!.attributes('tabindex')).toBe('0')
  })

  it('has one tab stop and moves with arrows, Home and End', async () => {
    const w = make({ renamable: true })
    await nextTick()
    expect(rows(w).map((r) => r.attributes('tabindex'))).toEqual(['0', '-1', '-1', '-1', '-1'])
    ;(rows(w)[0]!.element as HTMLElement).focus()
    key(document.activeElement!, 'ArrowDown')
    expect(focused()).toBe('Invoice export')
    key(document.activeElement!, 'End')
    expect(focused()).toBe('Old import')
    key(document.activeElement!, 'ArrowDown')
    expect(focused()).toBe('Old import')
    key(document.activeElement!, 'Home')
    key(document.activeElement!, 'ArrowUp')
    expect(focused()).toBe('Queue depth')
    key(document.activeElement!, 'ArrowDown', { altKey: true })
    expect(focused()).toBe('Queue depth')
  })

  it('reaches the actions with ArrowRight and returns with ArrowLeft, mirrored in RTL', async () => {
    const w = make({ renamable: true, deletable: true })
    ;(rows(w)[0]!.element as HTMLElement).focus()
    key(document.activeElement!, 'ArrowRight')
    expect(focused()).toBe('Rename Queue depth')
    key(document.activeElement!, 'ArrowRight')
    expect(focused()).toBe('Delete Queue depth')
    key(document.activeElement!, 'ArrowLeft')
    key(document.activeElement!, 'ArrowLeft')
    expect(focused()).toBe('Queue depth')
    w.element.setAttribute('dir', 'rtl')
    ;(w.element as HTMLElement).style.direction = 'rtl'
    key(document.activeElement!, 'ArrowLeft')
    expect(focused()).toBe('Rename Queue depth')
  })

  it('emits rename and delete from the built-in buttons', async () => {
    const w = make({ renamable: true, deletable: true })
    await w.find('[aria-label="Rename Invoice export"]').trigger('click')
    await w.find('[aria-label="Delete Invoice export"]').trigger('click')
    expect(w.emitted('rename')).toEqual([[items[1]]])
    expect(w.emitted('delete')).toEqual([[items[1]]])
    expect(w.emitted('update:selected')).toBeUndefined()
  })

  it('lets the actions slot replace the buttons and call the events', async () => {
    const w = mount(ConversationList, {
      props: { items: items.slice(0, 1), now: NOW },
      slots: { actions: (p: { item: { title: string }; remove: () => void; tabindex: number }) => h('button', { tabindex: p.tabindex, onClick: p.remove }, `Archive ${p.item.title}`) },
    })
    wrapper = w
    const button = w.find('[data-slot="conversation-list-actions"] button')
    expect(button.attributes('tabindex')).toBe('0')
    await button.trigger('click')
    expect(w.emitted('delete')).toEqual([[items[0]]])
  })

  it('keeps focus on a neighbour when the focused conversation is deleted', async () => {
    const list = ref(items)
    const Host = defineComponent({ setup: () => () => h(ConversationList, { items: list.value, now: NOW, deletable: true, onDelete: (item: { id: string | number }) => (list.value = list.value.filter((i) => i.id !== item.id)) }) })
    wrapper = mount(Host, { attachTo: document.body })
    const button = document.body.querySelector<HTMLElement>('[aria-label="Delete Invoice export"]')!
    button.focus()
    button.click()
    await nextTick()
    await nextTick()
    expect(focused()).toBe('Key rotation')
  })

  it('shows the empty state for no items or a bad value', () => {
    expect(make({ items: [] }).text()).toBe('No conversations yet')
    wrapper!.unmount()
    expect(make({ items: null }, { empty: 'Nothing here' }).text()).toBe('Nothing here')
  })

  it('translates through provider and prop, and takes a heading level', async () => {
    const w = mount(ConfigProvider, {
      props: { labels: { 'conversationList.today': 'Heute', 'conversationList.list': 'Verlauf' } },
      slots: { default: () => h(ConversationList, { items: items.slice(0, 1), now: NOW, headingLevel: 2, deletable: true, labels: { delete: 'Supprimer {title}' } }) },
    })
    wrapper = w
    await nextTick()
    expect(w.find('h2').text()).toBe('Heute')
    expect(w.find('[aria-label="Verlauf"]').exists()).toBe(true)
    expect(w.find('[aria-label="Supprimer Queue depth"]').exists()).toBe(true)
  })

  it('merges class and lets aria-label win', () => {
    const w = make({ class: 'max-w-xs', 'aria-label': 'History' })
    expect(w.classes()).toContain('max-w-xs')
    expect(w.attributes('aria-label')).toBe('History')
  })

  it.each([
    [[{ id: 'a', title: '', updatedAt: NOW }], /needs a non-empty `title`/],
    [[{ id: 'a', title: 'x', updatedAt: NOW }, { id: 'a', title: 'y', updatedAt: NOW }], /unique/],
    [[{ title: 'x', updatedAt: NOW }], /needs an `id`/],
  ])('rejects bad items in strict mode', async (bad, message) => {
    configureStrictMode('throw')
    const errors: string[] = []
    wrapper = mount(
      defineComponent({
        setup() {
          onErrorCaptured((e) => (errors.push(e.message), false))
          return () => h(ConversationList, { items: bad as never, now: NOW })
        },
      }),
    )
    await nextTick()
    await nextTick()
    expect(errors.join()).toMatch(message)
  })
})
