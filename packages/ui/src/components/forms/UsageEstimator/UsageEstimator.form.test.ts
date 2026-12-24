import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import UsageEstimator from './UsageEstimator.vue'
import Fieldset from '../Fieldset/Fieldset.vue'

const dimensions = [{ id: 'seats', label: 'Seats', unit: 'seats', max: 10, rate: 1 }]

describe('UsageEstimator disabled and name', () => {
  it('locks every control', () => {
    const w = mount(UsageEstimator, { props: { dimensions, disabled: true } })
    expect(w.find('input[role=spinbutton]').attributes('disabled')).toBeDefined()
    expect(w.find('[data-slot=slider]').attributes('data-disabled')).toBeDefined()
    expect(w.attributes('data-disabled')).toBeDefined()
  })

  it('posts each quantity under name[id], and nothing while disabled', () => {
    const form = (disabled: boolean) => mount({ render: () => h('form', [h(Fieldset, { legend: 'Plan', disabled }, { default: () => h(UsageEstimator, { dimensions, name: 'usage', defaultValue: { seats: 3 } }) })]) })
    expect(new FormData(form(false).element as HTMLFormElement).get('usage[seats]')).toBe('3')
    expect(new FormData(form(true).element as HTMLFormElement).get('usage[seats]')).toBeNull()
  })

  it('adds no form input or group role by default', () => {
    const w = mount(UsageEstimator, { props: { dimensions } })
    expect(w.find('[data-slot=usage-estimator-input]').exists()).toBe(false)
    expect(w.attributes('role')).toBeUndefined()
  })
})
