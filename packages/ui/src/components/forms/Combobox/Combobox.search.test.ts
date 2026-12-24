import { flushPromises, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Field from '../Field/Field.vue'
import { ModelPicker } from '../ModelPicker'
import { Combobox } from '.'

let wrapper: ReturnType<typeof mount> | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  vi.useRealTimers()
})

const cases = [
  ['Combobox', Combobox, 'combobox', (ids: string[]) => ids.map((id) => ({ value: id, label: `Name ${id}` }))],
  ['ModelPicker', ModelPicker, 'model-picker', (ids: string[]) => ids.map((id) => ({ id, label: `Name ${id}` }))],
] as const

describe.each(cases)('%s search and large lists', (_, component, slot, make) => {
  const mountIt = async (props: Record<string, unknown>) => {
    wrapper = mount(component as never, { props: props as never, attrs: { 'aria-label': 'Pick' }, attachTo: document.body })
    await flushPromises()
    return wrapper
  }
  const input = () => wrapper!.find<HTMLInputElement>('input[role=combobox]')
  const items = () => [...document.querySelectorAll(`[data-slot=${slot}-item]`)].map((i) => i.textContent!.trim())
  const text = () => document.querySelector(`[data-slot=${slot}-content]`)!.textContent!
  const type = async (value: string) => {
    await input().setValue(value)
    await flushPromises()
  }

  it('shows the label of a value set before the options arrive', async () => {
    await mountIt({ modelValue: 'b', options: [] })
    await wrapper!.setProps({ options: make(['a', 'b']) } as never)
    await flushPromises()
    expect(input().element.value).toBe('Name b')
  })

  it('shows server results with ignoreFilter and reports the typed term', async () => {
    await mountIt({ ignoreFilter: true, options: make(['a']) })
    await type('ACC-42')
    await wrapper!.setProps({ options: make(['b']) })
    await flushPromises()
    expect(items()).toEqual(['Name b'])
    expect(input().element.value).toBe('ACC-42')
    expect(wrapper!.emitted('update:searchTerm')).toEqual([['ACC-42']])
  })

  it('keeps the selected label after the server result no longer holds it', async () => {
    await mountIt({ ignoreFilter: true, modelValue: 'b', options: make(['b']) })
    await type('zz')
    await wrapper!.setProps({ options: make(['c']) })
    await input().trigger('keydown', { key: 'Escape' })
    await new Promise((r) => setTimeout(r, 10))
    expect(input().element.value).toBe('Name b')
    expect(wrapper!.emitted('update:searchTerm')!.at(-1)).toEqual([''])
  })

  it('shows loading and error text instead of the empty text', async () => {
    await mountIt({ options: [], loading: true, open: true })
    expect(text()).toContain('Loading options')
    expect(document.querySelector(`[data-slot=${slot}-empty]`)).toBeNull()
    await wrapper!.setProps({ loading: false, loadError: true })
    expect(text()).toContain('Could not load options')
    expect(document.querySelector(`[data-slot=${slot}-empty]`)).toBeNull()
    await wrapper!.setProps({ loadError: false })
    expect(document.querySelector(`[data-slot=${slot}-empty]`)).not.toBeNull()
  })

  it('renders at most limit options, filters all of them and says how many are left', async () => {
    await mountIt({ limit: 2, options: make(['a', 'b', 'c', 'd']) })
    await input().trigger('click')
    await flushPromises()
    expect(items()).toEqual(['Name a', 'Name b'])
    expect(document.querySelector(`[data-slot=${slot}-more]`)!.textContent!.trim()).toBe('2 more options not shown')
    await type('name d')
    expect(items()).toEqual(['Name d'])
    expect(document.querySelector(`[data-slot=${slot}-more]`)).toBeNull()
    await type('nothing')
    expect(document.querySelector(`[data-slot=${slot}-empty]`)).not.toBeNull()
  })
})

describe('Combobox groups', () => {
  it('renders headings for grouped options and filters inside them', async () => {
    wrapper = mount(Combobox, {
      props: { open: true, options: [{ value: 'a', label: 'Alpha', group: 'One' }, { label: 'Two', options: [{ value: 'b', label: 'Beta' }] }] },
      attrs: { 'aria-label': 'Pick' },
      attachTo: document.body,
    })
    await flushPromises()
    expect([...document.querySelectorAll('[data-slot=combobox-group-label]')].map((l) => l.textContent)).toEqual(['One', 'Two'])
    await wrapper.find('input').setValue('bet')
    await flushPromises()
    expect([...document.querySelectorAll('[data-slot=combobox-group]')].map((g) => g.hasAttribute('hidden'))).toEqual([true, false])
  })
})

describe('ModelPicker in a dialog', () => {
  it('does not open on the focus a dialog gives it', async () => {
    vi.useFakeTimers()
    wrapper = mount(
      { components: { ModelPicker }, template: `<div role="dialog"><ModelPicker aria-label="Model" :options="[{ id: 'a', label: 'A' }]" /></div>` },
      { attachTo: document.body },
    )
    await nextTick()
    await wrapper.find('input').trigger('focus')
    expect(wrapper.find('input').attributes('aria-expanded')).toBe('false')
  })
})

describe.each(cases)('%s in a form', (_, component, slot, make) => {
  it('shows the native message in the Field', async () => {
    wrapper = mount(
      { components: { Field, Control: component as never }, data: () => ({ options: make(['a']) }), template: '<form><Field label="Pick" required><Control :options="options" /></Field></form>' },
      { attachTo: document.body },
    )
    await flushPromises()
    const el = wrapper.find<HTMLInputElement>(`[data-slot=${slot}-input]`).element
    el.matches = ((selector: string) => selector === ':user-invalid') as never
    el.dispatchEvent(new Event('invalid'))
    await nextTick()
    expect(wrapper.find('[data-slot=field-error]').exists()).toBe(true)
  })
})
