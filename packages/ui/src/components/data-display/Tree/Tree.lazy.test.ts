import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import { checkState, flattenTree, type TreeItem } from './flatten'
import Tree from './Tree.vue'

type W = VueWrapper<any>
let wrappers: W[] = []
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
})
function mnt(props: Record<string, unknown>, opts: Record<string, unknown> = {}): W {
  const w = mount(Tree as any, { props: { label: 'Sample files', ...props }, attachTo: document.body, ...opts }) as W
  wrappers.push(w)
  return w
}
const node = (w: W, id: string) => w.find(`[data-id="${id}"]`)
async function key(el: Element, k: string) {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })
  el.dispatchEvent(e)
  await nextTick()
  await nextTick()
  return e
}
const tree: TreeItem[] = [{ id: 'dir', label: 'Folder', children: [{ id: 'on', label: 'On' }, { id: 'locked', label: 'Locked', disabled: true }, { id: 'sub', label: 'Sub', disabled: true, children: [{ id: 'deep', label: 'Deep' }] }] }]

describe('Tree large sibling lists', () => {
  it('flattens 40k siblings quickly and drops duplicates', () => {
    const items = Array.from({ length: 40_000 }, (_, i) => ({ id: `n${i}`, label: 'x' }))
    items.push({ id: 'n0', label: 'again' })
    const start = performance.now()
    const flat = flattenTree(items, new Set())
    expect(performance.now() - start).toBeLessThan(1000)
    expect(flat).toHaveLength(40_000)
    expect(flat[0]!.setsize).toBe(40_000)
  })
})

describe('Tree checking with disabled nodes', () => {
  it('leaves disabled leaves and disabled subtrees unchanged', async () => {
    const w = mnt({ items: tree, checkboxes: true })
    await node(w, 'dir').find('[data-slot=tree-checkbox]').trigger('click')
    expect(w.emitted('update:checked')).toEqual([[['on']]])
  })
  it('keeps what a disabled leaf already had', async () => {
    const w = mnt({ items: tree, checkboxes: true, checked: ['locked', 'on'] })
    expect(node(w, 'dir').attributes('aria-checked')).toBe('true')
    await node(w, 'dir').find('[data-slot=tree-checkbox]').trigger('click')
    expect(w.emitted('update:checked')).toEqual([[['locked']]])
  })
  it('derives a branch from all leaves when none is enabled', () => {
    const off: TreeItem = { id: 'a', label: 'a', children: [{ id: 'b', label: 'b', disabled: true }] }
    expect(checkState(off, new Set(['b']))).toBe('checked')
  })
})

describe('Tree controls in the item slot', () => {
  it('leaves Enter and Space to a button', async () => {
    const w = mnt({ items: tree }, { slots: { item: () => h('button', { type: 'button', class: 'inside' }, 'Open') } })
    const button = w.find('button.inside').element
    expect((await key(button, 'Enter')).defaultPrevented).toBe(false)
    expect((await key(button, ' ')).defaultPrevented).toBe(false)
    expect(w.emitted('select')).toBeUndefined()
  })
})

describe('Tree right to left', () => {
  it('swaps the expand and collapse keys and mirrors the closed chevron', async () => {
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({ direction: 'rtl' } as CSSStyleDeclaration)
    const w = mnt({ items: tree })
    expect(node(w, 'dir').find('[data-slot=tree-toggle] svg').classes()).toContain('rtl:rotate-180')
    await key(node(w, 'dir').element, 'ArrowLeft')
    expect(node(w, 'dir').attributes('aria-expanded')).toBe('true')
    await key(node(w, 'dir').element, 'ArrowRight')
    expect(node(w, 'dir').attributes('aria-expanded')).toBe('false')
    vi.restoreAllMocks()
  })
})

describe('Tree lazy children', () => {
  const lazy = (): TreeItem[] => [{ id: 'r', label: 'Remote', hasChildren: true }, { id: 'f', label: 'File' }]
  it('shows an unloaded branch and asks for its children once', async () => {
    const w = mnt({ items: lazy() })
    expect(node(w, 'r').attributes('aria-expanded')).toBe('false')
    await key(node(w, 'r').element, 'ArrowRight')
    expect(w.emitted('load-children')!.map((e: any) => e[0].id)).toEqual(['r'])
    await w.setProps({ items: [{ id: 'r', label: 'Remote', hasChildren: true, loading: true }, { id: 'f', label: 'File' }] })
    expect(node(w, 'r').attributes('aria-busy')).toBe('true')
    expect(node(w, 'r').find('[data-slot=tree-spinner]').exists()).toBe(true)
    expect(node(w, 'r').text()).toContain('Loading')
    await key(node(w, 'r').element, 'ArrowRight')
    expect(document.activeElement?.getAttribute('data-id')).not.toBe('f')
    await w.setProps({ items: [{ id: 'r', label: 'Remote', hasChildren: true, children: [{ id: 'c', label: 'Child' }] }] })
    expect(node(w, 'c').exists()).toBe(true)
    expect(w.emitted('load-children')).toHaveLength(1)
  })
  it('asks for a branch that starts expanded', async () => {
    const w = mnt({ items: lazy(), expanded: ['r'] })
    await nextTick()
    expect(w.emitted('load-children')).toHaveLength(1)
  })
  it('asks again after a collapse, for a retry', async () => {
    const w = mnt({ items: lazy() })
    for (const k of ['ArrowRight', 'ArrowLeft', 'ArrowRight']) await key(node(w, 'r').element, k)
    expect(w.emitted('load-children')).toHaveLength(2)
  })
  it('treats loaded empty children as a leaf', () => {
    const w = mnt({ items: [{ id: 'r', label: 'Remote', hasChildren: true, children: [] }] })
    expect(node(w, 'r').attributes('aria-expanded')).toBeUndefined()
  })
  it('passes a checked unloaded branch on to its children', async () => {
    const w = mnt({ items: lazy(), checkboxes: true, checked: ['r'], expanded: ['r'] })
    await w.setProps({ items: [{ id: 'r', label: 'Remote', hasChildren: true, children: [{ id: 'c', label: 'Child' }] }] })
    await nextTick()
    expect(w.emitted('update:checked')!.at(-1)).toEqual([['c']])
  })
})
