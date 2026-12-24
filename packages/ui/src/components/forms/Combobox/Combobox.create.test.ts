import { flushPromises, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { ModelPicker } from '../ModelPicker'
import { MultiSelect } from '../MultiSelect'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../Select'
import { Combobox } from '.'

afterEach(() => (document.body.innerHTML = ''))
const options = [{ value: 'a', label: 'Alpha' }]
const create = () => document.querySelector<HTMLElement>('[data-slot$=-create]')

describe('creatable', () => {
  it('Combobox offers a new value, emits create and closes', async () => {
    const w = mount(Combobox, { props: { creatable: true, options, defaultValue: 'a' }, attrs: { 'aria-label': 'Pick' }, attachTo: document.body })
    await w.find('input').setValue('  Delta ')
    await flushPromises()
    expect(create()!.textContent!.trim()).toBe('Create "Delta"')
    await w.find('input').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(w.emitted('create')).toEqual([['Delta']])
    expect(w.emitted('update:modelValue')).toBeUndefined()
    expect(w.find('input').attributes('aria-expanded')).toBe('false')
    expect(w.find('input').element.value).toBe('Alpha')
    await w.setProps({ options: [...options, { value: 'd', label: 'Delta' }], modelValue: 'd' })
    expect(w.find('input').element.value).toBe('Delta')
    w.unmount()
  })

  it('Combobox does not offer an existing label and is off by default', async () => {
    const w = mount(Combobox, { props: { creatable: true, options }, attrs: { 'aria-label': 'Pick' }, attachTo: document.body })
    await w.find('input').setValue('alpha')
    await flushPromises()
    expect(create()).toBeNull()
    await w.setProps({ creatable: false })
    await w.find('input').setValue('Delta')
    await flushPromises()
    expect(create()).toBeNull()
    w.unmount()
  })

  it('MultiSelect offers a new value and emits create from the keyboard', async () => {
    const w = mount(MultiSelect, { props: { creatable: true, options }, attrs: { 'aria-label': 'Pick' }, attachTo: document.body })
    await w.find('[data-slot=multi-select-trigger]').trigger('click')
    const input = w.find<HTMLInputElement>('[data-slot=multi-select-search-input]')
    await input.setValue('Delta')
    await nextTick()
    expect(create()!.getAttribute('role')).toBe('option')
    expect(create()!.textContent!.trim()).toBe('Create "Delta"')
    expect(w.text()).not.toContain('No results found')
    await input.trigger('keydown', { key: 'Enter' })
    expect(w.emitted('create')).toEqual([['Delta']])
    expect(w.emitted('update:modelValue')).toBeUndefined()
    expect(input.element.value).toBe('')
    w.unmount()
  })
})

const HIGHLIGHT = ['forced-color-adjust-none', 'bg-[Highlight]', 'text-[HighlightText]']

describe('highlighted option in forced colours', () => {
  it.each([
    ['Combobox', Combobox, { options }, 'combobox-item', 'highlighted'],
    ['ModelPicker', ModelPicker, { options: [{ id: 'a', label: 'Alpha' }] }, 'model-picker-item', 'highlighted'],
    ['MultiSelect', MultiSelect, { options }, 'multi-select-option', 'active'],
  ] as const)('%s uses the system highlight', async (_, component, props, slot, state) => {
    const w = mount(component as never, { props: { ...props, open: true } as never, attrs: { 'aria-label': 'Pick' }, attachTo: document.body })
    await flushPromises()
    const classes = document.querySelector(`[data-slot=${slot}]`)!.className.split(' ')
    for (const c of HIGHLIGHT) expect(classes).toContain(`forced-colors:data-[${state}]:${c}`)
    w.unmount()
  })

  it('SelectItem uses the system highlight', async () => {
    const w = mount(
      { components: { Select, SelectContent, SelectItem, SelectTrigger, SelectValue }, template: '<Select :open="true"><SelectTrigger aria-label="S"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="a">A</SelectItem></SelectContent></Select>' },
      { attachTo: document.body },
    )
    await flushPromises()
    const classes = document.querySelector('[data-slot=select-item]')!.className.split(' ')
    for (const c of HIGHLIGHT) expect(classes).toContain(`forced-colors:data-[highlighted]:${c}`)
    w.unmount()
  })
})
