import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import TreeSelect from './TreeSelect.vue'

afterEach(() => (document.body.innerHTML = ''))

const q = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as T | null
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-slot="tree-select-item"]')]
const labels = () => rows().map((r) => r.textContent?.trim())
const many = Array.from({ length: 2000 }, (_, i) => ({ id: `i${i}`, label: `Item ${i}` }))

async function open(props: Record<string, unknown>) {
  const w = mount(TreeSelect, { props: { open: true, ...props }, attrs: { 'aria-label': 'Pick' }, attachTo: document.body })
  await flushPromises()
  return w
}
async function type(text: string) {
  const input = q<HTMLInputElement>('[data-slot="tree-select-search-input"]')!
  input.value = text
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}
const key = async (name: string) => {
  ;(document.activeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
  await flushPromises()
}

const items = [{ id: 'r', label: 'Region', children: [{ id: 'a', label: 'Site A' }] }]

describe('TreeSelect server search', () => {
  it('emits the term and shows the items as given, opened', async () => {
    const w = await open({ items, ignoreFilter: true })
    await type('code-7')
    expect(w.emitted('update:searchTerm')).toEqual([['code-7']])
    expect(labels()).toEqual(['Region', 'Site A'])
    expect(q('[data-slot="tree-select-status"]')!.textContent).toBe('1 result')
    w.unmount()
  })

  it('keeps the label of a selected id that the server no longer returns', async () => {
    const w = await open({ items, ignoreFilter: true, modelValue: 'a' })
    await w.setProps({ items: [] })
    expect(q('[data-slot="tree-select-value"]')!.textContent).toBe('Site A')
    w.unmount()
  })

  it('filters itself without ignoreFilter and still emits the term', async () => {
    const w = await open({ items })
    await type('zzz')
    expect(rows()).toHaveLength(0)
    expect(w.emitted('update:searchTerm')).toEqual([['zzz']])
    w.unmount()
  })
})

describe('TreeSelect cascade with server search', () => {
  const region = (...sites: string[]) => ({ id: 'r', label: 'Region', children: sites.map((id) => ({ id, label: id })) })
  const other = { id: 'x', label: 'Other' }

  it.each([
    ['holds only some of its leaves', [region('a1'), other]],
    ['is absent', [other]],
  ])('keeps every leaf of a picked branch when the result %s', async (_, result) => {
    const w = await open({ items: [region('a1', 'a2'), other], multiple: true, cascade: true, ignoreFilter: true, modelValue: ['r'] })
    await type('o')
    await w.setProps({ items: result })
    q('[data-slot="tree-select-item"][data-id="x"]')!.click()
    await flushPromises()
    expect(w.emitted('update:modelValue')?.at(-1)).toEqual([['a1', 'a2', 'x']])
    w.unmount()
  })
})

describe('TreeSelect windowing', () => {
  it('renders every row unless asked', async () => {
    const w = await open({ items: many.slice(0, 100) })
    expect(rows()).toHaveLength(100)
    expect(q('[data-slot="tree-select-gap"]')).toBeNull()
    w.unmount()
  })

  it('renders a window with space for the rest', async () => {
    const w = await open({ items: many, virtual: true })
    expect(rows().length).toBeLessThan(30)
    expect(rows()[0]!.getAttribute('aria-setsize')).toBe('2000')
    expect(q<HTMLElement>('[data-slot="tree-select-gap"]')!.style.height).toBe(`${(2000 - rows().length) * 32}px`)
    w.unmount()
  })

  it('follows the scroll position and keeps the tab stop rendered', async () => {
    const w = await open({ items: many, virtual: true, rowHeight: 20 })
    const list = q('[data-slot="tree-select-tree"]')!
    list.scrollTop = 20_000
    list.dispatchEvent(new Event('scroll'))
    await flushPromises()
    expect(labels()).toContain('Item 1000')
    expect(labels()[0]).toBe('Item 0')
    expect(rows()[0]!.tabIndex).toBe(0)
    w.unmount()
  })

  it('moves the focus to rows that were not rendered', async () => {
    const w = await open({ items: many, virtual: true, searchable: false })
    rows()[0]!.focus()
    await key('End')
    expect((document.activeElement as HTMLElement).textContent?.trim()).toBe('Item 1999')
    await key('ArrowUp')
    expect((document.activeElement as HTMLElement).textContent?.trim()).toBe('Item 1998')
    await key('Home')
    expect((document.activeElement as HTMLElement).textContent?.trim()).toBe('Item 0')
    w.unmount()
  })

  it('scrolls to the selected row when the popup has a search box', async () => {
    const w = await open({ items: many, virtual: true, modelValue: 'i1500' })
    await flushPromises()
    expect(q('[data-slot="tree-select-tree"]')!.scrollTop).toBe(1500 * 32)
    expect(labels()).toContain('Item 1502')
    w.unmount()
  })
})
