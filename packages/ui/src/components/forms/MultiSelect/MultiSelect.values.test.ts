import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { configureStrictMode } from '../../../lib/contract'
import MultiSelect from './MultiSelect.vue'

afterEach(() => {
  configureStrictMode('off')
  document.documentElement.dir = ''
  document.body.innerHTML = ''
})

const options = [
  { value: 0, label: 'Zero' },
  { value: 7, label: 'Seven' },
]
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-slot="multi-select-option"]')]

describe('MultiSelect with numbers', () => {
  it('keeps the number type and passes the contract', async () => {
    configureStrictMode('throw')
    const errors: unknown[] = []
    const w = mount(MultiSelect, {
      props: { options, modelValue: [0], open: true },
      attrs: { 'aria-label': 'N' },
      attachTo: document.body,
      global: { config: { errorHandler: (e) => errors.push(e) } },
    })
    await flushPromises()
    expect(w.find('[data-slot="multi-select-chip"]').text()).toBe('Zero')
    rows()[1]!.click()
    expect(w.emitted('update:modelValue')).toEqual([[[0, 7]]])
    expect(errors).toEqual([])
    w.unmount()
  })
})

describe('MultiSelect and form reset', () => {
  it.each([
    ['v-model', 'v-model="v"', [7]],
    ['default value', ':default-value="[7]"', undefined],
  ])('restores the initial %s', async (_name, attrs, v) => {
    const w = mount(
      { components: { MultiSelect }, data: () => ({ v, options }), template: `<form><MultiSelect name="m" aria-label="M" :options="options" open ${attrs} /></form>` },
      { attachTo: document.body },
    )
    await flushPromises()
    rows()[0]!.click()
    await flushPromises()
    ;(w.element as HTMLFormElement).reset()
    await new Promise((r) => setTimeout(r, 10))
    await flushPromises()
    expect(new FormData(w.element as HTMLFormElement).getAll('m')).toEqual(['7'])
    w.unmount()
  })
})

describe('MultiSelect reading direction', () => {
  it.each([
    ['rtl', 'rtl'],
    ['', 'ltr'],
  ])('passes a "%s" page on to the portalled panel', async (page, expected) => {
    document.documentElement.dir = page
    const w = mount(MultiSelect, { props: { options, open: true, portal: true }, attrs: { 'aria-label': 'M' }, attachTo: document.body })
    await flushPromises()
    expect(document.querySelector('[data-slot="multi-select-content"]')!.closest('[dir]')!.getAttribute('dir')).toBe(expected)
    w.unmount()
  })
})
