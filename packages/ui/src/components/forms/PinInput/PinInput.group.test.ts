import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import PinInput from './PinInput.vue'

let wrapper: VueWrapper | undefined
afterEach(() => wrapper?.unmount())

const make = (props: Record<string, unknown>, slots: Record<string, string> = {}) => {
  wrapper = mount(PinInput, { props, attrs: { 'aria-label': 'Code' }, slots, attachTo: document.body })
  return wrapper
}
const separators = () => wrapper!.findAll('[data-slot=pin-input-separator]')

describe('PinInput groups', () => {
  it('draws no separator by default', () => {
    make({})
    expect(separators()).toHaveLength(0)
  })

  it('draws a hidden separator between groups', () => {
    make({ groupSize: 3 })
    expect(separators()).toHaveLength(1)
    expect(separators()[0].attributes('aria-hidden')).toBe('true')
    expect(separators()[0].text()).toBe('-')
    const order = [...wrapper!.element.children].map((c) => (c as HTMLElement).dataset.slot).filter((s) => s?.startsWith('pin-input-'))
    expect(order.indexOf('pin-input-separator')).toBe(3)
  })

  it('takes the separator slot and ignores a group size that does not split', () => {
    make({ groupSize: 2 }, { separator: '·' })
    expect(separators().map((s) => s.text())).toEqual(['·', '·'])
    wrapper!.unmount()
    for (const groupSize of [0, -1, 6, 1.5]) {
      make({ groupSize })
      expect(separators()).toHaveLength(0)
      wrapper!.unmount()
    }
  })

  it('still fills every cell from a paste', async () => {
    make({ groupSize: 3, type: 'number' })
    await flushPromises()
    const event = Object.assign(new Event('paste', { bubbles: true, cancelable: true }), { clipboardData: { getData: () => '123456' } })
    wrapper!.findAll('input[data-slot=pin-input-cell]')[0].element.dispatchEvent(event)
    await flushPromises()
    expect(wrapper!.emitted('complete')).toEqual([['123456']])
  })
})
