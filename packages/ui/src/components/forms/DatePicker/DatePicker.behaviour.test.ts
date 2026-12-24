import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import Calendar from '../Calendar/Calendar.vue'
import { createDate } from '../Calendar/dateMath'
import DatePicker from './DatePicker.vue'

const d = (y: number, m: number, day: number) => createDate(y, m - 1, day)
let wrappers: VueWrapper[] = []
const attrs = { 'aria-label': 'Day' }
function track<T extends VueWrapper>(w: T): T {
  wrappers.push(w)
  return w
}
const mountPicker = (props: Record<string, unknown> = {}) => track(mount(DatePicker, { props, attrs, attachTo: document.body }))
const trigger = (w: VueWrapper) => w.find('[data-slot=date-picker-trigger]')
async function open(w: VueWrapper) {
  await trigger(w).trigger('click')
  await flushPromises()
}

afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
})

describe('DatePicker', () => {
  it('formats the trigger in the same locale as the calendar when none is set', () => {
    const w = mountPicker({ modelValue: d(2024, 3, 5) })
    expect(trigger(w).text()).toBe('Mar 5, 2024')
  })

  it('shows the prop again when a controlled parent rejects a pick', async () => {
    const w = mountPicker({ modelValue: d(2024, 2, 10), locale: 'en-US' })
    await open(w)
    await w.find('[data-date="2024-02-20"]').trigger('click')
    await flushPromises()
    expect(trigger(w).text()).toBe('Feb 10, 2024')
  })

  it('passes numberOfMonths, weekNumbers, captionLayout and calendarLabels to the calendar', async () => {
    const w = mountPicker({ modelValue: d(2024, 2, 10), numberOfMonths: 2, weekNumbers: true, captionLayout: 'dropdown', calendarLabels: { previous: 'Back' } })
    await open(w)
    expect(w.findAll('table')).toHaveLength(2)
    expect(w.find('[data-slot=calendar-week-number]').exists()).toBe(true)
    expect(w.find('[data-slot=calendar-year-select]').exists()).toBe(true)
    expect(w.find('[data-slot=calendar-prev]').attributes('aria-label')).toBe('Back')
  })

  it('translates the calendar from the provider', async () => {
    const w = track(mount(ConfigProvider, { props: { labels: { 'calendar.next': 'Weiter' } }, slots: { default: () => h(DatePicker, { ...attrs }) }, attachTo: document.body }))
    await open(w)
    expect(w.findComponent(Calendar).find('[data-slot=calendar-next]').attributes('aria-label')).toBe('Weiter')
  })

  it('returns to its initial value on form reset', async () => {
    const onUpdate: unknown[] = []
    const w = track(mount({ render: () => h('form', [h(DatePicker, { ...attrs, locale: 'en-US', 'onUpdate:modelValue': (v: unknown) => onUpdate.push(v) })]) }, { attachTo: document.body }))
    await open(w)
    await w.find('[data-slot=calendar-day]').trigger('click')
    expect(trigger(w).text()).not.toBe('Pick a date')
    ;(w.element as HTMLFormElement).reset()
    await new Promise((r) => setTimeout(r, 5))
    expect(trigger(w).text()).toBe('Pick a date')
    expect(onUpdate.at(-1)).toBeNull()
  })
})

describe('DatePicker: form reset without a change', () => {
  it('keeps the submitted value', async () => {
    const w = track(mount({ render: () => h('form', [h(DatePicker, { ...attrs, name: 'day', modelValue: d(2024, 2, 10) })]) }, { attachTo: document.body }))
    const form = w.element as HTMLFormElement
    form.reset()
    await new Promise((r) => setTimeout(r, 5))
    expect(new FormData(form).get('day')).toBe('2024-02-10')
  })
})
