import { flushPromises, mount } from '@vue/test-utils'
import { ComboboxRoot } from 'reka-ui'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { configureStrictMode } from '../../../lib/contract'
import Combobox from './Combobox.vue'

afterEach(() => {
  configureStrictMode('off')
  document.documentElement.dir = ''
  document.body.innerHTML = ''
})

const texts = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
]
const numbers = [
  { value: 0, label: 'Zero' },
  { value: 7, label: 'Seven' },
]

async function reset(form: HTMLFormElement) {
  form.reset()
  await new Promise((r) => setTimeout(r, 10))
  await flushPromises()
  await nextTick()
}

const form = async (attrs: string, v?: string) => {
  const w = mount(
    { components: { Combobox }, data: () => ({ v, texts }), template: `<form><Combobox name="c" aria-label="C" :options="texts" ${attrs} /></form>` },
    { attachTo: document.body },
  )
  await flushPromises()
  return w
}
const pick = async (w: Awaited<ReturnType<typeof form>>, value: unknown) => {
  w.findComponent(ComboboxRoot).vm.$emit('update:modelValue', value)
  await flushPromises()
}
const shown = (w: Awaited<ReturnType<typeof form>>) => (w.find('input:not([type="hidden"])').element as HTMLInputElement).value
const posted = (w: Awaited<ReturnType<typeof form>>) => new FormData(w.element as HTMLFormElement).get('c')

describe('Combobox and form reset', () => {
  it.each([
    ['v-model', 'v-model="v"', 'b'],
    ['default value', 'default-value="b"', undefined],
  ])('restores the initial %s', async (_name, attrs, v) => {
    const w = await form(attrs, v)
    await pick(w, 'a')
    expect(shown(w)).toBe('Alpha')
    await reset(w.element as HTMLFormElement)
    expect(shown(w)).toBe('Beta')
    expect(posted(w)).toBe('b')
    w.unmount()
  })
})

describe('Combobox with numbers', () => {
  it('shows, emits and clears them', async () => {
    configureStrictMode('throw')
    const errors: unknown[] = []
    const w = mount(Combobox, {
      props: { options: numbers, modelValue: 0, clearable: true },
      attrs: { 'aria-label': 'N' },
      attachTo: document.body,
      global: { config: { errorHandler: (e) => errors.push(e) } },
    })
    await flushPromises()
    expect((w.find('input').element as HTMLInputElement).value).toBe('Zero')
    expect(w.find('[data-slot="combobox-clear"]').exists()).toBe(true)
    w.findComponent(ComboboxRoot).vm.$emit('update:modelValue', 7)
    w.findComponent(ComboboxRoot).vm.$emit('update:modelValue', null)
    expect(w.emitted('update:modelValue')).toEqual([[7], [null]])
    expect(errors).toEqual([])
    w.unmount()
  })
})

describe('Combobox reading direction', () => {
  it.each([
    ['a right-to-left page', 'rtl', {}, 'rtl'],
    ['the prop over the page', 'rtl', { dir: 'ltr' }, 'ltr'],
    ['a left-to-right page', '', {}, 'ltr'],
  ] as const)('follows %s', async (_name, page, props, expected) => {
    document.documentElement.dir = page
    const w = mount(Combobox, { props: { options: texts, open: true, ...props }, attrs: { 'aria-label': 'C' }, attachTo: document.body })
    await flushPromises()
    expect(w.find('[data-slot="combobox"]').attributes('dir')).toBe(expected)
    expect(document.querySelector('[data-slot="combobox-content"]')!.closest('[dir]')!.getAttribute('dir')).toBe(expected)
    w.unmount()
  })
})
