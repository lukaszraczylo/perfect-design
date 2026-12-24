import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import Tree from './Tree.vue'

type W = VueWrapper<any>
let wrappers: W[] = []
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
  document.documentElement.dir = ''
})
function mnt(props: Record<string, unknown>, opts: Record<string, unknown> = {}): W {
  const w = mount(Tree as any, { props: { label: 'Sample files', ...props }, attachTo: document.body, ...opts }) as W
  wrappers.push(w)
  return w
}
const flush = async () => {
  await nextTick()
  await nextTick()
}
const key = async (el: Element, k: string) => {
  el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
  await flush()
}
const many = Array.from({ length: 2000 }, (_, i) => ({ id: `n${i}`, label: `Node ${i}` }))

describe('Tree windowAfter', () => {
  it('renders every node by default', () => {
    expect(mnt({ items: many }).findAll('[data-slot=tree-item]')).toHaveLength(2000)
  })
  it('keeps the rows in view and the focused row, and moves focus to the last one', async () => {
    const w = mnt({ items: many, windowAfter: 500 })
    await flush()
    expect(w.findAll('[data-slot=tree-item]').length).toBeLessThan(100)
    expect(w.classes()).toContain('overflow-auto')
    await key(w.find('[data-id=n0]').element, 'End')
    expect((document.activeElement as HTMLElement).dataset.id).toBe('n1999')
    expect((document.activeElement as HTMLElement).getAttribute('aria-posinset')).toBe('2000')
  })
  it('follows the scroll position', async () => {
    const w = mnt({ items: many, windowAfter: 500 })
    await flush()
    const el = w.element as HTMLElement
    el.scrollTop = 28000
    await w.trigger('scroll')
    expect(w.find('[data-id=n1000]').exists()).toBe(true)
    expect(w.find('[data-id=n500]').exists()).toBe(false)
  })
})

describe('Tree controls in the item slot', () => {
  it('a click on a button in the row neither selects nor toggles', async () => {
    const w = mnt(
      { items: [{ id: 'a', label: 'A', children: [{ id: 'b', label: 'B' }] }] },
      { slots: { item: () => h('button', { type: 'button', class: 'act' }, 'Act') } },
    )
    await w.find('.act').trigger('click')
    expect(w.emitted('select')).toBeUndefined()
    expect(w.emitted('update:expanded')).toBeUndefined()
  })
})

describe('Tree lazy refetch', () => {
  it('asks again when an open node loses its loaded children', async () => {
    const w = mnt({ items: [{ id: 'a', label: 'A', hasChildren: true }], expanded: ['a'] })
    await flush()
    await w.setProps({ items: [{ id: 'a', label: 'A', hasChildren: true, children: [{ id: 'b', label: 'B' }] }] })
    await flush()
    await w.setProps({ items: [{ id: 'a', label: 'A', hasChildren: true }] })
    await flush()
    expect(w.emitted('load-children')).toHaveLength(2)
  })
})

describe('Tree right to left', () => {
  it('opens with ArrowLeft on a right-to-left page', async () => {
    document.documentElement.dir = 'rtl'
    const w = mnt({ items: [{ id: 'a', label: 'A', children: [{ id: 'b', label: 'B' }] }] })
    await key(w.find('[data-id=a]').element, 'ArrowLeft')
    expect(w.emitted('update:expanded')).toEqual([[['a']]])
  })
})
