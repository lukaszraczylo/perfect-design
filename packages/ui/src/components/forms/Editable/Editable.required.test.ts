import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import Editable from './Editable.vue'
import TagsInput from '../TagsInput/TagsInput.vue'
import Field from '../Field/Field.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

const inForm = (child: () => unknown) => {
  wrapper = mount(defineComponent(() => () => h('form', [child() as never])), { attachTo: document.body })
  return wrapper.element as HTMLFormElement
}

describe('required with no value blocks a native submit', () => {
  it('Editable', async () => {
    const form = inForm(() => h(Editable, { required: true, name: 'n', ariaLabel: 'Name' }))
    await flushPromises()
    expect(form.checkValidity()).toBe(false)
  })

  it('Editable with a value, disabled or readonly does not block', async () => {
    for (const props of [{ modelValue: 'x' }, { disabled: true }, { readonly: true }]) {
      const form = inForm(() => h(Editable, { required: true, name: 'n', ariaLabel: 'Name', ...props }))
      await flushPromises()
      expect(form.checkValidity()).toBe(true)
      wrapper!.unmount()
    }
  })

  it.each([{}, { name: 't' }])('TagsInput in a required Field %o shows the error', async (props) => {
    const form = inForm(() => h(Field, { label: 'Tags', required: true }, { default: () => h(TagsInput, props) }))
    await flushPromises()
    expect(form.checkValidity()).toBe(false)
    await flushPromises()
    expect(form.querySelector('[data-slot=field-error]')?.textContent).toBeTruthy()
  })

  it('TagsInput with tags submits, and the error clears when a tag is added', async () => {
    const form = inForm(() => h(Field, { label: 'Tags', required: true }, { default: () => h(TagsInput, { name: 't' }) }))
    await flushPromises()
    form.checkValidity()
    const input = form.querySelector<HTMLInputElement>('[data-slot=tags-input-input]')!
    input.value = 'a'
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flushPromises()
    await new Promise((r) => setTimeout(r))
    await flushPromises()
    expect(form.checkValidity()).toBe(true)
    expect(form.querySelector('[data-slot=field-error]')).toBeNull()
    expect(new FormData(form).getAll('t[0]')).toEqual(['a'])
  })
})
