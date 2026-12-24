import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MultiSelect } from '../MultiSelect'
import { TreeSelect } from '../TreeSelect'
import Field from './Field.vue'

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

// jsdom has no `:user-invalid`.
function stubUserInvalid() {
  const native = Element.prototype.matches
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
    return selector === ':user-invalid' ? !(this as HTMLInputElement).validity.valid : native.call(this, selector)
  })
}

describe('Field error of a validation input that goes away', () => {
  it.each([
    ['MultiSelect', MultiSelect, { options: [{ value: 'a', label: 'A' }] }, ['a']],
    ['TreeSelect', TreeSelect, { items: [{ id: 'a', label: 'A' }] }, 'a'],
  ])('%s clears the error once a value is picked', async (_name, component, props, value) => {
    stubUserInvalid()
    const w = mount(
      {
        components: { Field, Control: component },
        data: () => ({ props, v: undefined as unknown }),
        template: '<form><Field label="Pick" required><Control v-bind="props" :model-value="v" /></Field></form>',
      },
      { attachTo: document.body },
    )
    await flushPromises()
    ;(w.element as HTMLFormElement).checkValidity()
    await flushPromises()
    expect(w.find('[data-slot="field-error"]').exists()).toBe(true)
    await w.setData({ v: value })
    await flushPromises()
    expect(w.find('[data-slot="field-error"]').exists()).toBe(false)
    expect(w.find('button[aria-invalid="true"]').exists()).toBe(false)
    w.unmount()
  })
})
