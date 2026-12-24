import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { configureStrictMode } from '../../../lib/contract'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import Field from '../Field/Field.vue'
import TimeInput from '../TimeInput/TimeInput.vue'
import DateTimePicker from './DateTimePicker.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('dir')
  configureStrictMode('off')
})

async function host(props: Record<string, unknown> = {}, value: Date | null = null, zone?: string) {
  const model = ref<Date | null>(value)
  wrapper = mount(
    defineComponent(
      () => () =>
        h(ConfigProvider, { timeZone: zone }, () =>
          h('form', [h(Field, { label: 'Starts' }, () => h(DateTimePicker, { locale: 'en-US', name: 'starts', ...props, modelValue: model.value, 'onUpdate:modelValue': (v: Date | null) => (model.value = v) }))]),
        ),
    ),
    { attachTo: document.body },
  )
  await flushPromises()
  return model
}
const find = (slot: string) => wrapper!.find(`[data-slot=date-time-picker-${slot}]`)
const open = async () => {
  await find('trigger').trigger('click')
  await flushPromises()
}
const day = async (date: string) => {
  await wrapper!.find(`[data-date="${date}"]`).trigger('click')
  await flushPromises()
}
const time = async (value: string | null) => {
  wrapper!.findComponent(TimeInput).vm.$emit('update:modelValue', value)
  await flushPromises()
}
const posted = () => new FormData(wrapper!.find('form').element as HTMLFormElement).get('starts')
const march = new Date('2026-03-10T12:30:00Z')

describe('DateTimePicker', () => {
  it('shows one instant in the zone and posts it as UTC ISO', async () => {
    await host({ timeZone: 'Asia/Tokyo' }, march)
    expect(find('value').text()).toBe('Mar 10, 2026, 9:30 PM')
    expect(posted()).toBe('2026-03-10T12:30:00.000Z')
    await open()
    expect(wrapper!.find('[data-date="2026-03-10"]').attributes('data-selected')).toBeDefined()
    expect(wrapper!.findComponent(TimeInput).props('modelValue')).toBe('21:30')
    expect(find('zone').text()).toContain('Asia/Tokyo')
  })

  it('takes the zone of the ConfigProvider, and keeps the time when the day changes', async () => {
    const model = await host({}, march, 'America/New_York')
    await open()
    await day('2026-03-11')
    expect(model.value?.toISOString()).toBe('2026-03-11T12:30:00.000Z')
    await time('23:00')
    expect(model.value?.toISOString()).toBe('2026-03-12T03:00:00.000Z')
    expect(find('content').exists()).toBe(true)
  })

  it('holds a time typed before the day', async () => {
    const model = await host({ timeZone: 'UTC' })
    await open()
    await time('08:15')
    expect(model.value).toBeNull()
    await day(wrapper!.find('[data-slot=calendar-day][data-today]').attributes('data-date')!)
    expect(model.value?.toISOString().slice(11, 16)).toBe('08:15')
  })

  it('keeps the instant inside min and max', async () => {
    const min = new Date('2026-03-10T09:00:00Z')
    const max = new Date('2026-03-12T17:00:00Z')
    const model = await host({ timeZone: 'UTC', min: max, max: min }, march)
    await open()
    expect(wrapper!.findComponent(TimeInput).props()).toMatchObject({ min: '09:00', max: undefined })
    await day('2026-03-12')
    expect(wrapper!.findComponent(TimeInput).props()).toMatchObject({ min: undefined, max: '17:00' })
    await time('05:00')
    await day('2026-03-10')
    expect(model.value?.toISOString()).toBe('2026-03-10T09:00:00.000Z')
    expect(wrapper!.find('[data-date="2026-03-13"]').attributes('aria-disabled')).toBe('true')
  })

  it('clears, closes with Done and Escape, and restores on a form reset', async () => {
    const model = await host({ clearable: true, timeZone: 'UTC' }, march)
    await find('clear').trigger('click')
    expect(model.value).toBeNull()
    expect(posted()).toBe('')
    wrapper!.find('form').element.reset()
    await new Promise((r) => setTimeout(r))
    await flushPromises()
    expect(model.value?.toISOString()).toBe(march.toISOString())
    await open()
    await find('done').trigger('click')
    await flushPromises()
    expect(find('content').exists()).toBe(false)
    expect(document.activeElement).toBe(find('trigger').element)
    await open()
    await find('content').trigger('keydown', { key: 'Escape' })
    expect(find('content').exists()).toBe(false)
  })

  it('counts an invalid Date as empty and cannot open while readonly', async () => {
    await host({ readonly: true }, new Date('nope'))
    expect(find('value').text()).toBe('Pick a date and time')
    await open()
    expect(find('content').exists()).toBe(false)
  })

  it('shows the Field error when a required submit fails, without giving the Field id to its time input', async () => {
    await host({ required: true })
    ;(wrapper!.find('form').element as HTMLFormElement).checkValidity()
    await flushPromises()
    expect(wrapper!.find('[data-slot=field-error]').exists()).toBe(true)
    await open()
    expect(document.querySelectorAll(`[id="${find('trigger').attributes('id')}"]`)).toHaveLength(1)
  })

  it('leaves the popup direction to a right-to-left page and keeps the time left to right', async () => {
    document.documentElement.dir = 'rtl'
    await host()
    await open()
    expect(find('content').element.closest('[dir]')).toBe(document.documentElement)
    expect(wrapper!.find('[data-slot=time-input-segments]').attributes('dir')).toBe('ltr')
  })

  it('requires an accessible name', async () => {
    configureStrictMode('throw')
    const errors: unknown[] = []
    wrapper = mount(DateTimePicker, { attachTo: document.body, global: { config: { errorHandler: (e) => errors.push(e) } } })
    await flushPromises()
    expect(String(errors[0])).toContain('needs an accessible name')
  })

  it('requires clearLabel and dialogLabel to stay filled', async () => {
    configureStrictMode('throw')
    for (const labels of [{ clear: ' ' }, { dialog: ' ' }]) {
      const errors: unknown[] = []
      const w = mount(DateTimePicker, { attachTo: document.body, props: { clearable: true, labels }, attrs: { 'aria-label': 'Starts' }, global: { config: { errorHandler: (e) => errors.push(e) } } })
      await flushPromises()
      expect(errors).toHaveLength(1)
      w.unmount()
    }
  })
})
