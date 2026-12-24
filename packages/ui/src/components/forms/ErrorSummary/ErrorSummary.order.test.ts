import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import ErrorSummary from './ErrorSummary.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

const links = () => wrapper!.findAll('a').map((a) => a.text())
const page = (errors: () => Record<string, string>) =>
  mount(
    defineComponent(() => () => h('form', [h(ErrorSummary, { errors: errors() }), h('input', { id: 'first' }), h('input', { id: 'second' })])),
    { attachTo: document.body },
  )

describe('ErrorSummary order', () => {
  it('lists errors in the order of the fields on screen, unknown ids last', async () => {
    wrapper = page(() => ({ gone: 'No field', second: 'Second', first: 'First' }))
    await flushPromises()
    expect(links()).toEqual(['First', 'Second', 'No field'])
  })

  it('keeps the field order for errors set after mount', async () => {
    const errors = ref<Record<string, string>>({})
    wrapper = page(() => errors.value)
    errors.value = { second: 'Second', first: 'First' }
    await flushPromises()
    expect(links()).toEqual(['First', 'Second'])
  })
})
