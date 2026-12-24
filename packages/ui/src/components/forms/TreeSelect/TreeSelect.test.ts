import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import Field from '../Field/Field.vue'
import Dialog from '../../overlays/Dialog/Dialog.vue'
import DialogContent from '../../overlays/Dialog/DialogContent.vue'
import DialogTitle from '../../overlays/Dialog/DialogTitle.vue'
import TreeSelect from './TreeSelect.vue'
import type { TreeItem } from '../../data-display/Tree/flatten'

const items = (): TreeItem[] => [
  {
    id: 'docs',
    label: 'Documents',
    children: [
      { id: 'reports', label: 'Reports', children: [{ id: 'q1', label: 'Quarter one' }, { id: 'q2', label: 'Quarter two' }] },
      { id: 'notes', label: 'Notes' },
      { id: 'locked', label: 'Locked file', disabled: true },
    ],
  },
  { id: 'media', label: 'Media' },
]

let wrapper: VueWrapper | undefined
const tick = async () => {
  await flushPromises()
  await new Promise((r) => setTimeout(r, 0))
  await nextTick()
}
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.replaceChildren()
})
const q = <T extends Element = HTMLElement>(s: string) => document.body.querySelector<T>(s)
const slot = (s: string) => q(`[data-slot="${s}"]`)
const row = (id: string) => q(`[data-slot="tree-select-item"][data-id="${id}"]`)!
const ids = () => [...document.body.querySelectorAll<HTMLElement>('[data-slot="tree-select-item"]')].map((e) => e.dataset.id)
const trigger = () => q<HTMLButtonElement>('[data-slot="tree-select-trigger"]')!
const key = async (el: Element, k: string, extra: KeyboardEventInit = {}) => {
  el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra }))
  await tick()
}
const click = async (el: Element) => {
  ;(el as HTMLElement).click()
  await tick()
}
async function open(props: Record<string, unknown> = {}) {
  wrapper = mount(TreeSelect, { props: { items: items(), ...props }, attrs: { 'aria-label': 'Folder' }, attachTo: document.body })
  await tick()
  await click(trigger())
  return wrapper
}
const last = (w: VueWrapper, event = 'update:modelValue') => w.emitted(event)?.at(-1)?.[0]
const type = async (value: string) => {
  const input = q<HTMLInputElement>('[data-slot="tree-select-search-input"]')!
  input.value = value
  input.dispatchEvent(new Event('input'))
  await tick()
}

describe('TreeSelect: trigger and popup', () => {
  it('shows the placeholder, opens a named popup with a tree and only the roots', async () => {
    const w = await open()
    expect(slot('tree-select-placeholder')!.textContent).toBe('Select...')
    expect(trigger().getAttribute('aria-expanded')).toBe('true')
    expect(trigger().getAttribute('aria-haspopup')).toBe('dialog')
    expect(slot('tree-select-content')!.getAttribute('aria-label')).toBe('Options')
    expect(q('[role="tree"]')!.getAttribute('aria-label')).toBe('Options')
    expect(q('[role="tree"]')!.getAttribute('aria-multiselectable')).toBeNull()
    expect(ids()).toEqual(['docs', 'media'])
    expect(row('docs').getAttribute('aria-expanded')).toBe('false')
    expect(row('media').hasAttribute('aria-expanded')).toBe(false)
    expect(row('docs').getAttribute('aria-level')).toBe('1')
    expect(w.emitted('update:open')).toEqual([[true]])
  })
  it('single mode picks a node, closes and returns focus to the trigger', async () => {
    const w = await open()
    await click(row('media'))
    expect(last(w)).toBe('media')
    expect(slot('tree-select-content')).toBeNull()
    expect(trigger().textContent).toContain('Media')
    expect(document.activeElement).toBe(trigger())
  })
  it('the chevron expands without picking', async () => {
    const w = await open()
    await click(row('docs').querySelector('[data-slot="tree-select-toggle"]')!)
    expect(ids()).toEqual(['docs', 'reports', 'notes', 'locked', 'media'])
    expect(last(w, 'update:expanded')).toEqual(['docs'])
    expect(w.emitted('update:modelValue')).toBeUndefined()
  })
  it('opening reveals the selected node and marks it', async () => {
    await open({ modelValue: 'q2' })
    expect(row('q2').getAttribute('aria-selected')).toBe('true')
    expect(row('q1').getAttribute('aria-selected')).toBe('false')
    expect(row('q2').getAttribute('aria-level')).toBe('3')
  })
  it('a disabled node cannot be picked', async () => {
    const w = await open({ defaultExpanded: ['docs'] })
    await click(row('locked'))
    expect(row('locked').getAttribute('aria-disabled')).toBe('true')
    expect(w.emitted('update:modelValue')).toBeUndefined()
  })
  it('leafOnly makes a branch expand instead of being picked', async () => {
    const w = await open({ leafOnly: true })
    expect(row('docs').hasAttribute('aria-selected')).toBe(false)
    await click(row('docs'))
    expect(ids()).toContain('notes')
    expect(w.emitted('update:modelValue')).toBeUndefined()
    await click(row('notes'))
    expect(last(w)).toBe('notes')
  })
  it('a value that is not in the tree is shown and kept', async () => {
    const w = await open({ multiple: true, modelValue: ['ghost'] })
    expect(trigger().textContent).toContain('ghost')
    await click(row('media'))
    expect(last(w)).toEqual(['ghost', 'media'])
  })
  it('a controlled value the parent keeps stays, and undefined clears', async () => {
    const w = await open({ modelValue: 'media' })
    await click(row('docs'))
    expect(trigger().textContent).toContain('Media')
    await w.setProps({ modelValue: undefined })
    await tick()
    expect(slot('tree-select-placeholder')).not.toBeNull()
  })
  it('follows v-model:open', async () => {
    const w = await open({ open: false })
    expect(slot('tree-select-content')).toBeNull()
    await w.setProps({ open: true })
    await tick()
    expect(slot('tree-select-content')).not.toBeNull()
  })
  it.each([['disabled'], ['readonly']])('%s never opens', async (state) => {
    await open({ [state]: true, modelValue: 'media', clearable: true })
    expect(slot('tree-select-content')).toBeNull()
    expect(slot('tree-select-clear')).toBeNull()
  })
  it('merges class on the root and forwards attributes to the trigger', async () => {
    wrapper = mount(TreeSelect, { props: { items: [], class: 'w-40' }, attrs: { 'data-test': 'x', 'aria-label': 'Folder' }, attachTo: document.body })
    expect(wrapper.classes()).toContain('w-40')
    expect(trigger().dataset.test).toBe('x')
    expect(wrapper.attributes('data-slot')).toBe('tree-select')
  })
  it('unknown size and variant fall back to the default classes', async () => {
    const classes = (props: Record<string, unknown>) => mount(TreeSelect, { props: { items: [], ...props } }).get('button').classes().sort()
    expect(classes({ size: 'huge', variant: 'x', shape: 'y', status: 'z' })).toEqual(classes({}))
    expect(classes({ size: 'sm' })).not.toEqual(classes({}))
  })
  it('clear in cascade mode keeps the leaves of a disabled branch', async () => {
    const tree = [{ id: 'd', label: 'Archive', disabled: true, children: [{ id: 'a', label: 'Old file' }] }, { id: 'x', label: 'File' }]
    const w = await open({ items: tree, multiple: true, cascade: true, clearable: true, defaultValue: ['a', 'x'], open: false })
    await click(slot('tree-select-clear')!)
    expect(w.emitted('update:modelValue')!.at(-1)).toEqual([['a']])
  })
  it.each(['disabled', 'readonly'])('closes for good when %s turns on while it is open', async (state) => {
    const w = await open({ open: undefined })
    if (!slot('tree-select-content')) await click(trigger())
    expect(slot('tree-select-content')).not.toBeNull()
    await w.setProps({ [state]: true })
    await tick()
    expect(w.emitted('update:open')!.at(-1)).toEqual([false])
    await w.setProps({ [state]: false })
    await tick()
    expect(slot('tree-select-content')).toBeNull()
  })
  it('clear empties the selection, keeps disabled picks and focuses the trigger', async () => {
    const w = await open({ multiple: true, clearable: true, defaultValue: ['locked', 'media'], open: false })
    await click(slot('tree-select-clear')!)
    expect(last(w)).toEqual(['locked'])
    expect(document.activeElement).toBe(trigger())
  })
  it('collapses extra chips and translates built-in text', async () => {
    await open({ multiple: true, maxVisible: 1, modelValue: ['media', 'notes'], labels: { more: '{count} weitere', options: 'Ordner' } })
    expect(slot('tree-select-overflow')!.textContent).toBe('1 weitere')
    expect(q('[role="tree"]')!.getAttribute('aria-label')).toBe('Ordner')
  })
  it('reads labels from a ConfigProvider', () => {
    wrapper = mount(ConfigProvider, { props: { labels: { 'treeSelect.placeholder': 'Choisir' } }, slots: { default: () => h(TreeSelect, { items: [] }) } })
    expect(wrapper.text()).toContain('Choisir')
  })
  it('huge and RTL labels render as text', async () => {
    const label = `<b>${'מסמך'.repeat(100)}</b>`
    await open({ items: [{ id: 'x', label }] })
    expect(row('x').textContent).toContain(label)
  })
  it('does not render the children of collapsed nodes, with 2000 nodes', async () => {
    const big = Array.from({ length: 20 }, (_, i) => ({ id: `g${i}`, label: `Group ${i}`, children: Array.from({ length: 100 }, (_, j) => ({ id: `g${i}n${j}`, label: `Node ${i}.${j}` })) }))
    await open({ items: big, multiple: true, cascade: true })
    expect(ids()).toHaveLength(20)
  })
})

describe('TreeSelect: multiple selection', () => {
  it('without cascade nodes are independent and the popup stays open', async () => {
    const w = await open({ multiple: true, defaultExpanded: ['docs'] })
    expect(q('[role="tree"]')!.getAttribute('aria-multiselectable')).toBe('true')
    await click(row('docs'))
    expect(last(w)).toEqual(['docs'])
    expect(row('docs').getAttribute('aria-checked')).toBe('true')
    expect(row('notes').getAttribute('aria-checked')).toBe('false')
    expect(row('docs').hasAttribute('aria-selected')).toBe(false)
    await click(row('docs'))
    expect(last(w)).toEqual([])
    expect(slot('tree-select-content')).not.toBeNull()
  })
  it('cascade holds enabled leaf ids and derives the parents', async () => {
    const w = await open({ multiple: true, cascade: true, defaultExpanded: ['docs', 'reports'] })
    await click(row('docs'))
    expect(last(w)).toEqual(['q1', 'q2', 'notes'])
    expect(row('docs').getAttribute('aria-checked')).toBe('true')
    await click(row('q1'))
    expect(row('docs').getAttribute('aria-checked')).toBe('mixed')
    expect(row('reports').getAttribute('aria-checked')).toBe('mixed')
    await click(row('docs'))
    expect(last(w)).toEqual(['q2', 'notes', 'q1'])
    await click(row('docs'))
    expect(last(w)).toEqual([])
  })
  it('cascade reads a branch id in the model as all its leaves, without emitting', async () => {
    const w = await open({ multiple: true, cascade: true, modelValue: ['reports'] })
    expect(w.emitted('update:modelValue')).toBeUndefined()
    expect(row('reports').getAttribute('aria-checked')).toBe('true')
    await click(row('q1'))
    expect(last(w)).toEqual(['q2'])
  })
  it('cascade with leafOnly never puts a branch in the model', async () => {
    const lazy: TreeItem[] = [{ id: 'a', label: 'A', children: [{ id: 'later', label: 'Later', hasChildren: true }, { id: 'leaf', label: 'Leaf' }] }]
    const w = await open({ items: lazy, multiple: true, cascade: true, leafOnly: true })
    await click(row('a'))
    expect(last(w)).toEqual(['leaf'])
    await click(row('a'))
    expect(last(w)).toEqual([])
  })
})

describe('TreeSelect: search', () => {
  it('keeps the ancestors of each match, announces the count and keeps cascade state from the whole tree', async () => {
    await open({ multiple: true, cascade: true, defaultValue: ['q1'] })
    await type('two')
    expect(ids()).toEqual(['docs', 'reports', 'q2'])
    expect(q('[role="status"]')!.textContent).toBe('1 result')
    expect(row('reports').getAttribute('aria-checked')).toBe('mixed')
  })
  it('a matching branch can still be expanded to all its children', async () => {
    await open()
    await type('reports')
    expect(ids()).toEqual(['docs', 'reports'])
    await click(row('reports').querySelector('[data-slot="tree-select-toggle"]')!)
    expect(ids()).toEqual(['docs', 'reports', 'q1', 'q2'])
  })
  it('shows and announces the empty text', async () => {
    await open({ emptyText: 'Nothing here' })
    await type('zzz')
    expect(ids()).toEqual([])
    expect(slot('tree-select-empty')!.textContent).toContain('Nothing here')
    expect(q('[role="status"]')!.textContent).toBe('Nothing here')
  })
  it('forgets the term on close', async () => {
    await open()
    await type('two')
    await key(document.activeElement!, 'Escape')
    await click(trigger())
    expect(q<HTMLInputElement>('[data-slot="tree-select-search-input"]')!.value).toBe('')
  })
})

describe('TreeSelect: keyboard', () => {
  it.each(['Enter', 'ArrowDown', 'ArrowUp'])('leaves %s to an input method while it composes', async (name) => {
    await open()
    const input = slot('tree-select-search-input')!
    const event = new KeyboardEvent('keydown', { key: name, isComposing: true, bubbles: true, cancelable: true })
    input.dispatchEvent(event)
    await tick()
    expect(event.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(input)
  })
  it('moves from the search box into the tree and back', async () => {
    await open()
    const input = slot('tree-select-search-input')!
    expect(document.activeElement).toBe(input)
    await key(input, 'ArrowDown')
    expect(document.activeElement).toBe(row('docs'))
    await key(row('docs'), 'ArrowUp')
    expect(document.activeElement).toBe(input)
  })
  it('arrows, Home, End, expand, collapse and Enter', async () => {
    const w = await open({ searchable: false })
    expect(document.activeElement).toBe(row('docs'))
    await key(row('docs'), 'ArrowRight')
    await key(row('docs'), 'ArrowRight')
    expect(document.activeElement).toBe(row('reports'))
    await key(row('reports'), 'End')
    expect(document.activeElement).toBe(row('media'))
    await key(row('media'), 'Home')
    await key(row('docs'), 'ArrowDown')
    await key(row('reports'), 'ArrowLeft')
    expect(document.activeElement).toBe(row('docs'))
    await key(row('docs'), 'ArrowLeft')
    expect(ids()).toEqual(['docs', 'media'])
    await key(row('docs'), 'Enter')
    expect(last(w)).toBe('docs')
    expect(slot('tree-select-content')).toBeNull()
  })
  it('Space toggles in multiple mode', async () => {
    const w = await open({ multiple: true, searchable: false })
    await key(row('docs'), ' ')
    expect(last(w)).toEqual(['docs'])
  })
  it('left and right swap in RTL', async () => {
    await open({ searchable: false })
    row('docs').style.direction = 'rtl'
    await key(row('docs'), 'ArrowLeft')
    expect(row('docs').getAttribute('aria-expanded')).toBe('true')
    await key(row('docs'), 'ArrowRight')
    expect(row('docs').getAttribute('aria-expanded')).toBe('false')
  })
  it('the portalled popup takes the direction of the trigger', async () => {
    wrapper = mount(TreeSelect, { props: { items: items() }, attachTo: document.body })
    ;(wrapper.element as HTMLElement).style.direction = 'rtl'
    await click(trigger())
    expect(slot('tree-select-content')!.getAttribute('dir')).toBe('rtl')
  })
  it('typeahead jumps to the next label', async () => {
    await open({ searchable: false })
    await key(row('docs'), 'm')
    expect(document.activeElement).toBe(row('media'))
  })
  it('Escape closes and returns focus', async () => {
    await open({ searchable: false })
    await key(document.activeElement!, 'Escape')
    expect(slot('tree-select-content')).toBeNull()
    expect(document.activeElement).toBe(trigger())
  })
  it('Tab out of the tree closes, Shift+Tab goes back to the trigger', async () => {
    await open({ searchable: false })
    await key(row('docs'), 'Tab', { shiftKey: true })
    expect(slot('tree-select-content')).toBeNull()
    expect(document.activeElement).toBe(trigger())
  })
  it('Tab past the tree leaves the default move to the browser', async () => {
    await open()
    await key(slot('tree-select-search-input')!, 'ArrowDown')
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    row('docs').dispatchEvent(tab)
    await tick()
    expect(tab.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(trigger())
    expect(slot('tree-select-content')).toBeNull()
  })
  it('typing on the closed trigger opens with that search', async () => {
    await open({ open: undefined })
    await key(document.activeElement!, 'Escape')
    await key(trigger(), 'm')
    expect(q<HTMLInputElement>('[data-slot="tree-select-search-input"]')!.value).toBe('m')
  })
  it('keeps focus in the popup when the focused node goes away', async () => {
    const w = await open({ searchable: false })
    row('media').focus()
    await w.setProps({ items: [items()[0]] })
    await tick()
    expect(document.activeElement).toBe(row('docs'))
  })
})

describe('TreeSelect: lazy children', () => {
  const lazy = (): TreeItem[] => [{ id: 'remote', label: 'Remote', hasChildren: true }]
  it('asks once per opening and shows loading, then the children', async () => {
    const w = await open({ items: lazy(), multiple: true, cascade: true, defaultValue: ['remote'] })
    await click(row('remote').querySelector('[data-slot="tree-select-toggle"]')!)
    expect(w.emitted('load-children')).toHaveLength(1)
    await w.setProps({ items: [{ ...lazy()[0], loading: true }] })
    await tick()
    expect(row('remote').getAttribute('aria-busy')).toBe('true')
    expect(q('[role="status"]')!.textContent).toBe('Loading')
    await w.setProps({ items: [{ ...lazy()[0], children: [{ id: 'r1', label: 'First' }] }] })
    await tick()
    expect(row('r1').getAttribute('aria-checked')).toBe('true')
    expect(w.emitted('load-children')).toHaveLength(1)
  })
})

describe('TreeSelect: forms', () => {
  const Host = (props: Record<string, unknown>, value = ref<unknown>(props.initial ?? null)) =>
    defineComponent({
      setup: () => () =>
        h('form', [h(TreeSelect, { items: items(), name: 'folder', 'aria-label': 'Folder', ...props, modelValue: value.value as string | string[] | null, 'onUpdate:modelValue': (v: unknown) => (value.value = v) })]),
    })
  const data = () => new FormData(q<HTMLFormElement>('form')!).getAll('folder')

  it('submits one value per pick and nothing when empty', async () => {
    wrapper = mount(Host({ multiple: true, initial: ['media', 'notes'] }), { attachTo: document.body })
    expect(data()).toEqual(['media', 'notes'])
    wrapper.unmount()
    wrapper = mount(Host({}), { attachTo: document.body })
    expect(data()).toEqual([])
  })
  it('required blocks submit while empty', async () => {
    wrapper = mount(Host({ required: true }), { attachTo: document.body })
    expect(q<HTMLFormElement>('form')!.checkValidity()).toBe(false)
    expect(trigger().getAttribute('aria-describedby')).toBeTruthy()
  })
  it('a native reset restores the loaded value', async () => {
    wrapper = mount(Host({ initial: 'media' }), { attachTo: document.body })
    await click(trigger())
    await click(row('docs'))
    expect(data()).toEqual(['docs'])
    q<HTMLFormElement>('form')!.reset()
    await tick()
    expect(data()).toEqual(['media'])
  })
  it('takes id, invalid, disabled and the description from Field', () => {
    wrapper = mount(Field, { props: { label: 'Folder', error: 'Pick one', disabled: true }, slots: { default: () => h(TreeSelect, { items: [] }) }, attachTo: document.body })
    expect(q('label')!.getAttribute('for')).toBe(trigger().id)
    expect(trigger().disabled).toBe(true)
    expect(trigger().getAttribute('aria-invalid')).toBe('true')
    expect(trigger().getAttribute('aria-describedby')).toBeTruthy()
  })
})

describe('TreeSelect: inside a Dialog', () => {
  it('opens, picks and Escape closes only the popup', async () => {
    const picked = ref<unknown>(null)
    wrapper = mount(
      defineComponent({
        setup: () => () =>
          h(Dialog, { defaultOpen: true }, () =>
            h(DialogContent, { 'aria-describedby': undefined }, () => [h(DialogTitle, () => 'Move'), h(TreeSelect, { items: items(), 'aria-label': 'Folder', 'onUpdate:modelValue': (v: unknown) => (picked.value = v) })]),
          ),
      }),
      { attachTo: document.body },
    )
    await tick()
    await click(trigger())
    await key(document.activeElement!, 'Escape')
    expect(slot('tree-select-content')).toBeNull()
    expect(slot('dialog-content')).not.toBeNull()
    await click(trigger())
    await click(row('media'))
    expect(picked.value).toBe('media')
    expect(slot('dialog-content')).not.toBeNull()
  })
})
