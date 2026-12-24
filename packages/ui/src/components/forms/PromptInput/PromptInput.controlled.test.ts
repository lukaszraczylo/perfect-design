import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import PromptInput from './PromptInput.vue'

let wrapper: VueWrapper | undefined
afterEach(() => wrapper?.unmount())

const make = (props: Record<string, unknown>) => {
  wrapper = mount(PromptInput, { props, attrs: { 'aria-label': 'Prompt' } })
  return wrapper.find('textarea')
}

describe('PromptInput controlled by a parent that rejects changes', () => {
  it('shows the model again after typing', async () => {
    const area = make({ modelValue: 'a' })
    await area.setValue('abc')
    await flushPromises()
    expect(area.element.value).toBe('a')
    expect(wrapper!.emitted('update:modelValue')).toEqual([['abc']])
  })

  it('keeps the text after a rejected clear on send', async () => {
    const area = make({ modelValue: 'a' })
    await area.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(wrapper!.emitted('submit')).toEqual([['a']])
    expect(area.element.value).toBe('a')
  })

  it('keeps the text when uncontrolled', async () => {
    const area = make({})
    await area.setValue('abc')
    await flushPromises()
    expect(area.element.value).toBe('abc')
  })
})
