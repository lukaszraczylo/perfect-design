import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import DateInput from '../DateInput/DateInput.vue'
import DateRangePicker from '../DateRangePicker/DateRangePicker.vue'
import Field from '../Field/Field.vue'
import TimeInput from '../TimeInput/TimeInput.vue'
import TimeRangePicker from '../TimeRangePicker/TimeRangePicker.vue'
import DatePicker from './DatePicker.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

const error = () => wrapper!.find('[data-slot=field-error]')
async function inForm(component: unknown, value: () => unknown) {
  wrapper = mount(
    defineComponent(() => () => h('form', [h(Field, { label: 'When', required: true }, () => h(component as never, { modelValue: value() }))])),
    { attachTo: document.body },
  )
  await flushPromises()
  return wrapper.element as HTMLFormElement
}

describe('a failed native submit shows the Field error', () => {
  const day = new Date(2026, 0, 5)
  it.each([
    ['DatePicker', DatePicker, null, day],
    ['DateRangePicker', DateRangePicker, null, { start: day, end: day }],
    ['TimeRangePicker', TimeRangePicker, null, { from: '2026-01-05T10:00:00Z', to: '2026-01-05T11:00:00Z' }],
    ['TimeInput', TimeInput, null, '10:00'],
    ['DateInput', DateInput, '', '2026-01-05'],
  ])('%s: empty and required', async (_, component, empty, filled) => {
    const model = ref<unknown>(empty)
    const form = await inForm(component, () => model.value)
    expect(error().exists()).toBe(false)
    expect(form.checkValidity()).toBe(false)
    await flushPromises()
    expect(error().text()).not.toBe('')
    model.value = filled
    await flushPromises()
    expect(error().exists()).toBe(false)
  })

  it('a form reset removes the error', async () => {
    const form = await inForm(DatePicker, () => undefined)
    form.checkValidity()
    await flushPromises()
    form.reset()
    await new Promise((r) => setTimeout(r))
    await flushPromises()
    expect(error().exists()).toBe(false)
  })

  it('TimeInput does not post a disabled value', async () => {
    wrapper = mount(defineComponent(() => () => h('form', [h(TimeInput, { 'aria-label': 'At', name: 't', modelValue: '10:00', disabled: true })])))
    expect([...new FormData(wrapper.element as HTMLFormElement).keys()]).toEqual([])
  })
})
