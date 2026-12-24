import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { h } from 'vue'
import PlanPicker from './PlanPicker.vue'
import Field from '../Field/Field.vue'

const plans = [{ id: 'a', name: 'Sample plan A', price: 1 }]
const make = (props: Record<string, unknown> = {}) =>
  mount({ render: () => h('form', [h(Field, { label: 'Plan', required: true }, { default: () => h(PlanPicker, { plans, name: 'plan', ...props }) })]) }, { attachTo: document.body })

describe('PlanPicker required', () => {
  it('blocks a native submit until a plan is chosen', async () => {
    const w = make()
    const form = w.element as HTMLFormElement
    expect(form.checkValidity()).toBe(false)
    await w.find('[role=radio]').trigger('click')
    await flushPromises()
    expect(form.checkValidity()).toBe(true)
    expect(new FormData(form).get('plan')).toBe('a')
    w.unmount()
  })

  it('passes the focus of the hidden input to the plans', async () => {
    const w = make()
    await w.find('[data-slot=plan-picker-input]').trigger('focus')
    expect(document.activeElement?.getAttribute('role')).toBe('radio')
    w.unmount()
  })
})
