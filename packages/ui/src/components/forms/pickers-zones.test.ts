import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import ConfigProvider from '../layout/ConfigProvider/ConfigProvider.vue'
import DateRangePicker from './DateRangePicker/DateRangePicker.vue'
import TimeRangePicker from './TimeRangePicker/TimeRangePicker.vue'
import TimeInput from './TimeInput/TimeInput.vue'
import type { CalendarRange } from './Calendar/dateMath'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const day = async (date: string) => {
  await wrapper!.find(`[data-date="${date}"]`).trigger('click')
  await flushPromises()
}

// Both New York changes of 2024, and a month boundary for the zones ahead of UTC.
const RANGES: [string, string][] = [
  ['2024-03-09', '2024-03-10'],
  ['2024-03-10', '2024-03-11'],
  ['2024-11-02', '2024-11-03'],
  ['2024-11-03', '2024-11-04'],
  ['2024-03-30', '2024-03-31'],
]

describe.each(['America/New_York', 'Asia/Tokyo', 'UTC'])('with TZ=%s', (tz) => {
  const before = process.env.TZ
  beforeAll(() => {
    process.env.TZ = tz
    // Guards the cases below: a runner that ignores TZ would test one zone three times.
    expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(tz)
  })
  afterAll(() => {
    if (before === undefined) delete process.env.TZ
    else process.env.TZ = before
  })

  it.each(RANGES)('DateRangePicker gives the model the picked days %s to %s', async (from, to) => {
    const model = ref<CalendarRange | null>(null)
    const [y, m] = from.split('-').map(Number) as [number, number]
    model.value = { start: new Date(y, m - 1, 15), end: new Date(y, m - 1, 16) }
    wrapper = mount(
      defineComponent(() => () => h('form', [h(DateRangePicker, { 'aria-label': 'Days', name: 'days', locale: 'en-US', open: true, modelValue: model.value, 'onUpdate:modelValue': (v: CalendarRange | null) => (model.value = v) })])),
      { attachTo: document.body },
    )
    await flushPromises()
    await day(from)
    await day(to)
    expect([iso(model.value!.start), iso(model.value!.end)]).toEqual([from, to])
    const data = new FormData(wrapper.element as HTMLFormElement)
    expect([data.get('days[from]'), data.get('days[to]')]).toEqual([from, to])
  })

  // New York is west of the provider zone and Tokyo east of it.
  it('DateRangePicker keeps the days of a range that ends at the device end of day under a provider zone', async () => {
    const modelValue = { start: new Date(2024, 2, 10), end: new Date(2024, 2, 12, 23, 59, 59, 999) }
    wrapper = mount(
      defineComponent(() => () => h(ConfigProvider, { timeZone: 'UTC' }, () => h('form', [h(DateRangePicker, { 'aria-label': 'Days', name: 'days', locale: 'en-US', modelValue })]))),
      { attachTo: document.body },
    )
    await flushPromises()
    const data = new FormData(document.querySelector('form')!)
    expect([data.get('days[from]'), data.get('days[to]')]).toEqual(['2024-03-10', '2024-03-12'])
  })

  // [zone of the picker, typed from, typed to, expected instants]
  it.each([
    ['America/New_York', ['2024-03-10', '01:30'], ['2024-03-10', '03:30'], ['2024-03-10T06:30:00.000Z', '2024-03-10T07:30:00.000Z']],
    ['America/New_York', ['2024-11-03', '00:30'], ['2024-11-03', '02:30'], ['2024-11-03T04:30:00.000Z', '2024-11-03T07:30:00.000Z']],
    ['Asia/Tokyo', ['2024-03-10', '00:00'], ['2024-03-10', '23:00'], ['2024-03-09T15:00:00.000Z', '2024-03-10T14:00:00.000Z']],
    ['UTC', ['2024-11-03', '00:00'], ['2024-11-04', '00:00'], ['2024-11-03T00:00:00.000Z', '2024-11-04T00:00:00.000Z']],
  ] as const)('TimeRangePicker in %s gives the model the typed wall clock %s to %s', async (timeZone, from, to, expected) => {
    const model = ref<{ from: string; to: string } | null>(null)
    wrapper = mount(
      defineComponent(() => () => h(TimeRangePicker, { 'aria-label': 'Range', variant: 'inline', locale: 'en-US', timeZone, now: '2024-03-15T12:00:00Z', modelValue: model.value, 'onUpdate:modelValue': (v: unknown) => (model.value = v as { from: string; to: string }) })),
      { attachTo: document.body },
    )
    await wrapper.find('[data-slot=time-range-picker-preset][data-preset=custom]').trigger('click')
    const field = (end: 'from' | 'to') => wrapper!.find(`[data-slot=time-range-picker-${end}] input[type=date]`)
    const time = (i: number) => wrapper!.findAllComponents(TimeInput)[i]!
    await field('from').setValue(from[0])
    time(0).vm.$emit('update:modelValue', from[1])
    await field('to').setValue(to[0])
    time(1).vm.$emit('update:modelValue', to[1])
    await flushPromises()
    await wrapper.find('[data-slot=time-range-picker-apply]').trigger('click')
    await flushPromises()
    expect([model.value?.from, model.value?.to]).toEqual(expected)
    expect([field('from'), field('to')].map((f) => (f.element as HTMLInputElement).value)).toEqual([from[0], to[0]])
  })

  it('TimeRangePicker takes a calendar day in its own zone, whatever the browser zone is', async () => {
    const model = ref<{ from: string; to: string } | null>({ from: '2024-03-01T12:00:00.000Z', to: '2024-03-02T12:00:00.000Z' })
    wrapper = mount(
      defineComponent(() => () => h(TimeRangePicker, { 'aria-label': 'Range', variant: 'inline', locale: 'en-US', timeZone: 'Asia/Tokyo', modelValue: model.value, 'onUpdate:modelValue': (v: unknown) => (model.value = v as { from: string; to: string }) })),
      { attachTo: document.body },
    )
    await flushPromises()
    await day('2024-03-10')
    await day('2024-03-11')
    await wrapper.find('[data-slot=time-range-picker-apply]').trigger('click')
    await flushPromises()
    expect([model.value!.from, model.value!.to]).toEqual(['2024-03-10T12:00:00.000Z', '2024-03-11T12:00:00.000Z'])
  })
})
