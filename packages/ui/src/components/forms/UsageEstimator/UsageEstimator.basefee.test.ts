import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import UsageEstimator from './UsageEstimator.vue'
import { estimateTotal } from './estimate'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  vi.useRealTimers()
})

const dimensions = [{ id: 'seats', label: 'Seats', unit: 'seats', rate: 5, max: 10, min: 2 }]
const total = () => wrapper!.find('[data-slot=usage-estimator-total]').text()

describe('UsageEstimator base fee', () => {
  it('is part of the pure total', () => {
    expect(estimateTotal(dimensions, { seats: 2 }, 20)).toBe(30)
    expect(estimateTotal([], undefined, 20)).toBe(20)
    for (const bad of [-1, NaN, Infinity]) expect(estimateTotal(dimensions, { seats: 2 }, bad)).toBe(10)
  })

  it('adds a row and raises the total', () => {
    wrapper = mount(UsageEstimator, { props: { dimensions, baseFee: 20, modelValue: { seats: 2 } } })
    expect(wrapper.find('[data-slot=usage-estimator-base]').text()).toContain('Base fee')
    expect(wrapper.find('[data-slot=usage-estimator-base]').text()).toContain('$20')
    expect(total()).toContain('$30')
  })

  it('draws no row by default, or without the breakdown', () => {
    wrapper = mount(UsageEstimator, { props: { dimensions, modelValue: { seats: 2 } } })
    expect(wrapper.find('[data-slot=usage-estimator-base]').exists()).toBe(false)
    wrapper.unmount()
    wrapper = mount(UsageEstimator, { props: { dimensions, baseFee: 20, showBreakdown: false, modelValue: { seats: 2 } } })
    expect(wrapper.find('[data-slot=usage-estimator-base]').exists()).toBe(false)
    expect(total()).toContain('$30')
  })
})
