import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, type Component } from 'vue'
import Input from '../Input/Input.vue'
import Textarea from '../Textarea/Textarea.vue'
import PasswordInput from '../PasswordInput/PasswordInput.vue'
import SearchInput from '../SearchInput/SearchInput.vue'

const reset = async (form: Element) => {
  ;(form as HTMLFormElement).reset()
  await new Promise((r) => setTimeout(r))
  await flushPromises()
}

describe.each([
  ['Input', Input, 'input'],
  ['Textarea', Textarea, 'textarea'],
  ['PasswordInput', PasswordInput, 'input'],
  ['SearchInput', SearchInput, 'input'],
] as [string, Component, string][])('%s form reset', (_name, control, selector) => {
  const host = () =>
    mount(
      defineComponent({
        data: () => ({ v: 'first' }),
        render() {
          return h('form', [h(control, { 'aria-label': 'A', modelValue: this.v, 'onUpdate:modelValue': (v: string) => (this.v = v) })])
        },
      }),
      { attachTo: document.body },
    )

  it('restores the initial value and emits it', async () => {
    const w = host()
    await w.find(selector).setValue('edited')
    await reset(w.element)
    expect(w.vm.v).toBe('first')
    expect((w.find(selector).element as HTMLInputElement).value).toBe('first')
    w.unmount()
  })

  it('keeps showing an untouched value', async () => {
    const w = host()
    await reset(w.element)
    expect((w.find(selector).element as HTMLInputElement).value).toBe('first')
    w.unmount()
  })
})
