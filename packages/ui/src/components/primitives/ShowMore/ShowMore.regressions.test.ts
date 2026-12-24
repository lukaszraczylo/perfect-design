import { describe, expect, it, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { h } from 'vue'
import ShowMore from './ShowMore.vue'

const size = (el: Element, scrollHeight: number, clientHeight: number) => {
  Object.defineProperty(el, 'scrollHeight', { value: scrollHeight, configurable: true })
  Object.defineProperty(el, 'clientHeight', { value: clientHeight, configurable: true })
}
const content = (w: VueWrapper) => w.find('[data-slot="show-more-content"]').element as HTMLElement
let mounted: VueWrapper | undefined
afterEach(() => mounted?.unmount())

describe('ShowMore content changes', () => {
  it('shows the toggle when DOM content grows after mount', async () => {
    const w = (mounted = mount(ShowMore, { slots: { default: '<p>Short</p>' } }))
    expect(w.find('button').exists()).toBe(false)
    size(content(w), 288, 72)
    content(w).querySelector('p')!.textContent = 'Much longer text'
    await flushPromises()
    expect(w.find('button').exists()).toBe(true)
  })

  it('expands when focus reaches a clipped link', async () => {
    const w = (mounted = mount(ShowMore, { slots: { default: () => h('a', { href: '/x' }, 'Hidden') }, attachTo: document.body }))
    size(content(w), 288, 72)
    content(w).getBoundingClientRect = () => ({ top: 0, bottom: 72 }) as DOMRect
    content(w).append(' more')
    await flushPromises()
    const link = w.find('a').element
    link.getBoundingClientRect = () => ({ top: 200, bottom: 224 }) as DOMRect
    await w.find('a').trigger('focusin')
    expect(w.attributes('data-state')).toBe('expanded')
    expect(w.emitted('update:expanded')).toEqual([[true]])
  })

  it('stays collapsed when the focused link is visible', async () => {
    const w = (mounted = mount(ShowMore, { slots: { default: () => h('a', { href: '/x' }, 'Seen') }, attachTo: document.body }))
    size(content(w), 288, 72)
    content(w).getBoundingClientRect = () => ({ top: 0, bottom: 72 }) as DOMRect
    w.find('a').element.getBoundingClientRect = () => ({ top: 10, bottom: 30 }) as DOMRect
    content(w).append(' more')
    await flushPromises()
    await w.find('a').trigger('focusin')
    expect(w.attributes('data-state')).toBe('collapsed')
  })
})
