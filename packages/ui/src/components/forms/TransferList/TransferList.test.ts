import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, onErrorCaptured } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { configureStrictMode } from '../../../lib/contract'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import Field from '../Field/Field.vue'
import TransferList from './TransferList.vue'

afterEach(() => {
  configureStrictMode('off')
  document.body.innerHTML = ''
})

const options = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
  { value: 'c', label: 'Gamma', disabled: true },
  { value: 'd', label: 'Delta' },
]

const build = async (props: Record<string, unknown> = {}) => {
  const w = mount(TransferList, { props: { options, ...props }, attrs: { 'aria-label': 'Columns' }, attachTo: document.body })
  await flushPromises()
  return w
}
type Wrapper = Awaited<ReturnType<typeof build>>
type Side = 'available' | 'chosen'
const rows = (w: Wrapper, side: Side) => w.findAll(`[data-slot="transfer-list-${side}"] [data-slot="transfer-list-option"]`)
const names = (w: Wrapper, side: Side) => rows(w, side).map((r) => r.text())
const button = (w: Wrapper, key: string) => w.find(`[data-slot="transfer-list-${key}"]`)
const list = (w: Wrapper, side: Side) => w.find(`[data-slot="transfer-list-${side}"] [role="listbox"]`)
const last = (w: Wrapper) => w.emitted('update:modelValue')?.at(-1)?.[0]
const status = (w: Wrapper) => w.find('[data-slot="transfer-list-status"]').text()

describe('TransferList moves', () => {
  it('moves the selected rows and announces the count', async () => {
    const w = await build({ class: 'gap-6' })
    expect(w.classes()).toContain('gap-6')
    expect(button(w, 'add').attributes('disabled')).toBeDefined()
    await rows(w, 'available')[1]!.trigger('click')
    expect(rows(w, 'available')[1]!.attributes('aria-selected')).toBe('true')
    await button(w, 'add').trigger('click')
    await nextTick()
    expect(last(w)).toEqual(['b'])
    expect(names(w, 'chosen')).toEqual(['Beta'])
    expect(status(w)).toBe('1 item added')
    w.unmount()
  })

  it.each([
    ['add-all', [], ['a', 'b', 'd'], '3 items added'],
    ['remove-all', ['a', 'c', 'd'], ['c'], '2 items removed'],
  ])('%s leaves disabled items where they are', async (key, start, end, said) => {
    const w = await build({ defaultValue: start })
    await button(w, key).trigger('click')
    await nextTick()
    expect(last(w)).toEqual(end)
    expect(status(w)).toBe(said)
    w.unmount()
  })

  it('removes the selected rows, and a double click moves one', async () => {
    const w = await build({ defaultValue: ['a', 'b'] })
    await rows(w, 'chosen')[0]!.trigger('click')
    await button(w, 'remove').trigger('click')
    expect(last(w)).toEqual(['b'])
    await rows(w, 'available')[0]!.trigger('dblclick')
    expect(last(w)).toEqual(['b', 'a'])
    w.unmount()
  })

  it('moves the focus on when the pressed button becomes disabled', async () => {
    const w = await build()
    ;(button(w, 'add-all').element as HTMLButtonElement).focus()
    await button(w, 'add-all').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(list(w, 'chosen').element)
    w.unmount()
  })

  it('leaves a parent in control', async () => {
    const w = await build({ modelValue: ['a'] })
    await button(w, 'add-all').trigger('click')
    expect(names(w, 'chosen')).toEqual(['Alpha'])
    w.unmount()
  })
})

describe('TransferList search', () => {
  it('filters one list and moves only what is shown', async () => {
    const w = await build()
    await rows(w, 'available')[0]!.trigger('click')
    await w.find('[data-slot="transfer-list-search"]').setValue('lt')
    expect(names(w, 'available')).toEqual(['Delta'])
    expect(button(w, 'add').attributes('disabled')).toBeDefined()
    await button(w, 'add-all').trigger('click')
    expect(last(w)).toEqual(['d'])
    await w.find('[data-slot="transfer-list-search"]').setValue('zz')
    expect(list(w, 'available').text()).toBe('No matches')
    w.unmount()
  })

  it('can be left out', async () => {
    const w = await build({ searchable: false })
    expect(w.find('[data-slot="transfer-list-search"]').exists()).toBe(false)
    expect(list(w, 'chosen').text()).toBe('No items')
    w.unmount()
  })
})

describe('TransferList keyboard', () => {
  it('moves the active row, selects with Space and moves with Enter', async () => {
    const w = await build()
    const box = list(w, 'available')
    await box.trigger('focus')
    const activeText = () => document.getElementById(box.attributes('aria-activedescendant')!)!.textContent!.trim()
    await box.trigger('keydown', { key: 'End' })
    expect(activeText()).toBe('Delta')
    await box.trigger('keydown', { key: 'Home' })
    await box.trigger('keydown', { key: 'ArrowDown' })
    expect(activeText()).toBe('Beta')
    await box.trigger('keydown', { key: 'ArrowUp' })
    await box.trigger('keydown', { key: ' ' })
    await box.trigger('keydown', { key: 'Enter' })
    expect(last(w)).toEqual(['a'])
    // With nothing selected, Enter takes the active row.
    await box.trigger('keydown', { key: 'Enter' })
    expect(last(w)).toEqual(['a', 'b'])
    expect(activeText()).toBe('Gamma')
    await box.trigger('keydown', { key: 'Enter' })
    expect(last(w)).toEqual(['a', 'b'])
    w.unmount()
  })

  it('selects all with Ctrl+A and ignores other shortcuts', async () => {
    const w = await build()
    const box = list(w, 'available')
    await box.trigger('keydown', { key: 'a', ctrlKey: true })
    expect(rows(w, 'available').map((r) => r.attributes('aria-selected'))).toEqual(['true', 'true', 'false', 'true'])
    await box.trigger('keydown', { key: 'ArrowDown', altKey: true })
    await box.trigger('keydown', { key: 'x' })
    expect(w.emitted('update:modelValue')).toBeUndefined()
    w.unmount()
  })
})

describe('TransferList states and forms', () => {
  it('does nothing while disabled', async () => {
    const w = await build({ disabled: true, defaultValue: ['a'] })
    await rows(w, 'available')[0]!.trigger('click')
    await rows(w, 'available')[0]!.trigger('dblclick')
    expect(button(w, 'remove-all').attributes('disabled')).toBeDefined()
    expect(list(w, 'available').attributes('tabindex')).toBe('-1')
    expect(w.emitted('update:modelValue')).toBeUndefined()
    w.unmount()
  })

  it('submits numbers, keeps a chosen value without an option and restores on reset', async () => {
    const w = mount(
      {
        components: { TransferList },
        data: () => ({ v: [7, 9], options: [{ value: 7, label: 'Seven' }, { value: 8, label: 'Eight' }] }),
        template: '<form><TransferList v-model="v" name="n" aria-label="N" :options="options" /></form>',
      },
      { attachTo: document.body },
    )
    await flushPromises()
    const form = w.element as HTMLFormElement
    expect(new FormData(form).getAll('n')).toEqual(['7', '9'])
    expect(w.find('[data-slot="transfer-list-chosen"]').text()).toContain('9')
    await w.find('[data-slot="transfer-list-remove-all"]').trigger('click')
    form.reset()
    await new Promise((r) => setTimeout(r, 10))
    await flushPromises()
    expect(new FormData(form).getAll('n')).toEqual(['7', '9'])
    w.unmount()
  })

  it('blocks submit while required and empty, inside a Field', async () => {
    const w = mount(
      { components: { Field, TransferList }, data: () => ({ options }), template: '<form><Field label="Columns" required><TransferList :options="options" /></Field></form>' },
      { attachTo: document.body },
    )
    await flushPromises()
    const form = w.element as HTMLFormElement
    const group = w.find('[data-slot="transfer-list"]')
    expect(group.attributes('aria-labelledby')).toBe(w.find('label').attributes('id'))
    expect(form.checkValidity()).toBe(false)
    await w.find('[data-slot="transfer-list-add-all"]').trigger('click')
    await flushPromises()
    expect(form.checkValidity()).toBe(true)
    w.unmount()
  })
})

describe('TransferList text and contract', () => {
  it('takes labels from the prop and the provider', async () => {
    const w = mount({ render: () => h(ConfigProvider, { labels: { 'transferList.available': 'Frei' } }, () => h(TransferList, { options, labels: { add: 'Dazu' }, 'aria-label': 'x' })) })
    expect(w.text()).toContain('Frei')
    expect(w.text()).toContain('Dazu')
  })

  async function errorsOf(props: Record<string, unknown>) {
    configureStrictMode('throw')
    const errors: Error[] = []
    const Host = defineComponent({
      setup() {
        onErrorCaptured((e) => (errors.push(e as Error), false))
        return () => h(TransferList, props)
      },
    })
    const w = mount(Host, { attachTo: document.body })
    await flushPromises()
    await new Promise((r) => setTimeout(r))
    w.unmount()
    return errors.map((e) => e.message)
  }

  it.each([
    ['no accessible name', { options }, 'accessible name'],
    ['a duplicate value', { options: [options[0], options[0]], 'aria-label': 'x' }, 'unique `value`'],
    ['an empty value', { options: [{ value: '', label: 'None' }], 'aria-label': 'x' }, 'non-empty string `value`'],
  ])('throws for %s', async (_name, props, message) => {
    const errors = await errorsOf(props)
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain(message)
  })

  it('accepts a named list', async () => {
    expect(await errorsOf({ options, 'aria-label': 'Columns' })).toEqual([])
  })
})
