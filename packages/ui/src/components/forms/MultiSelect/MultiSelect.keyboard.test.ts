import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import MultiSelect from './MultiSelect.vue'

afterEach(() => (document.body.innerHTML = ''))

const options = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B' },
]

const open = async (props: Record<string, unknown> = {}) => {
  const w = mount(MultiSelect, { props: { options, ...props }, attrs: { 'aria-label': 'Pick' }, attachTo: document.body })
  await w.find('[data-slot="multi-select-trigger"]').trigger('click')
  await flushPromises()
  return w
}

describe('MultiSelect Tab from a portalled panel', () => {
  it.each([
    ['Tab moves on from the trigger', false, false],
    ['Shift+Tab stays on the trigger', true, true],
  ])('%s', async (_name, shiftKey, prevented) => {
    const w = await open({ portal: true })
    const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true })
    ;(document.activeElement as HTMLElement).dispatchEvent(event)
    await flushPromises()
    expect(document.activeElement).toBe(w.find('[data-slot="multi-select-trigger"]').element)
    expect(event.defaultPrevented).toBe(prevented)
    expect(document.querySelector('[data-slot="multi-select-content"]')).toBeNull()
    w.unmount()
  })
})

describe('MultiSelect and disabled', () => {
  it('stays closed after it is enabled again', async () => {
    const w = await open()
    await w.setProps({ disabled: true })
    await w.setProps({ disabled: false })
    await flushPromises()
    expect(w.find('[data-slot="multi-select-content"]').exists()).toBe(false)
    expect(w.emitted('update:open')?.at(-1)).toEqual([false])
    w.unmount()
  })
})
