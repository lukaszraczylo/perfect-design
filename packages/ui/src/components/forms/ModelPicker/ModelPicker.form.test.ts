import { flushPromises, mount } from '@vue/test-utils'
import { ComboboxRoot } from 'reka-ui'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import ModelPicker from './ModelPicker.vue'

afterEach(() => {
  document.documentElement.dir = ''
  document.body.innerHTML = ''
})

const options = [
  { id: 'a', label: 'Alpha' },
  { id: 'b', label: 'Beta' },
]

describe('ModelPicker and form reset', () => {
  it.each([
    ['v-model', 'v-model="v"', 'b'],
    ['default value', 'default-value="b"', undefined],
  ])('restores the initial %s', async (_name, attrs, v) => {
    const w = mount(
      { components: { ModelPicker }, data: () => ({ v, options }), template: `<form><ModelPicker name="m" aria-label="M" :options="options" ${attrs} /></form>` },
      { attachTo: document.body },
    )
    await flushPromises()
    w.findComponent(ComboboxRoot).vm.$emit('update:modelValue', 'a')
    await flushPromises()
    ;(w.element as HTMLFormElement).reset()
    await new Promise((r) => setTimeout(r, 10))
    await flushPromises()
    await nextTick()
    expect((w.find('input:not([type="hidden"])').element as HTMLInputElement).value).toBe('Beta')
    expect(new FormData(w.element as HTMLFormElement).get('m')).toBe('b')
    w.unmount()
  })
})

describe('ModelPicker reading direction', () => {
  it.each([
    ['rtl', 'rtl'],
    ['', 'ltr'],
  ])('follows a "%s" page, also in the portalled list', async (page, expected) => {
    document.documentElement.dir = page
    const w = mount(ModelPicker, { props: { options, open: true }, attrs: { 'aria-label': 'M' }, attachTo: document.body })
    await flushPromises()
    expect(w.find('[data-slot="model-picker"]').attributes('dir')).toBe(expected)
    expect(document.querySelector('[data-slot="model-picker-content"]')!.closest('[dir]')!.getAttribute('dir')).toBe(expected)
    w.unmount()
  })
})
