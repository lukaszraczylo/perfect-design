import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import DateInput from '../DateInput/DateInput.vue'
import DateRangePicker from '../DateRangePicker/DateRangePicker.vue'
import TimeRangePicker from '../TimeRangePicker/TimeRangePicker.vue'

let wrapper: VueWrapper | undefined
beforeEach(() => (document.documentElement.dir = 'rtl'))
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('dir')
})

describe('date controls in a right-to-left page', () => {
  it.each([
    ['DateRangePicker', DateRangePicker, { 'aria-label': 'Days', open: true }],
    ['TimeRangePicker', TimeRangePicker, { 'aria-label': 'Range', variant: 'inline' }],
    ['DateInput', DateInput, { 'aria-label': 'Day' }],
  ] as const)('%s forces no left-to-right direction', async (_, component, props) => {
    wrapper = mount(component as never, { attachTo: document.body, props: props as never })
    await flushPromises()
    const forced = [...document.body.querySelectorAll('[dir=ltr]')].filter((el) => el.getAttribute('data-slot') !== 'time-input-segments')
    expect(forced).toEqual([])
  })
})
