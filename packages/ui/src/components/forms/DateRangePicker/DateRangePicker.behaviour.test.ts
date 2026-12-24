import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import { createDate } from '../Calendar/dateMath'
import DateRangePicker from './DateRangePicker.vue'

const d = (y: number, m: number, day: number) => createDate(y, m - 1, day)
let wrappers: VueWrapper[] = []
const attrs = { 'aria-label': 'Stay' }
function track<T extends VueWrapper>(w: T): T {
  wrappers.push(w)
  return w
}
const trigger = (w: VueWrapper) => w.find('[data-slot=date-range-picker-trigger]')
async function open(w: VueWrapper) {
  await trigger(w).trigger('click')
  await flushPromises()
}
const provide = (props: Record<string, unknown>, child: Record<string, unknown> = {}) =>
  track(mount(ConfigProvider, { props, slots: { default: () => h(DateRangePicker, { ...attrs, ...child }) }, attachTo: document.body }))

afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
})

describe('DateRangePicker', () => {
  const labels = {
    'dateRangePicker.placeholder': 'Zeitraum',
    'dateRangePicker.clear': 'Leeren',
    'dateRangePicker.required': 'Pflicht',
    'dateRangePicker.dialog': 'Zeitraum wählen',
    'dateRangePicker.presets': 'Vorlagen',
    'calendar.previous': 'Zurück',
  }

  it('reads labels and size from the provider', async () => {
    const w = provide({ labels, size: 'lg' }, { required: true, presets: [{ label: 'A', range: { start: d(2024, 2, 1), end: d(2024, 2, 2) } }] })
    expect(trigger(w).text()).toBe('Zeitraum')
    expect(trigger(w).classes()).toContain('h-11')
    expect(w.find('[data-slot=date-range-picker-required]').text()).toBe('Pflicht')
    await open(w)
    expect(w.find('[role=dialog]').attributes('aria-label')).toBe('Zeitraum wählen')
    expect(w.find('[data-slot=date-range-picker-presets]').attributes('aria-label')).toBe('Vorlagen')
    expect(w.find('[data-slot=calendar-prev]').attributes('aria-label')).toBe('Zurück')
  })

  it('lets its own props beat the provider and forwards calendar options', async () => {
    const w = provide({ labels }, { placeholder: 'Own', dialogLabel: 'Own dialog', calendarLabels: { previous: 'Back' }, weekNumbers: true, captionLayout: 'dropdown' })
    expect(trigger(w).text()).toBe('Own')
    await open(w)
    expect(w.find('[role=dialog]').attributes('aria-label')).toBe('Own dialog')
    expect(w.find('[data-slot=calendar-prev]').attributes('aria-label')).toBe('Back')
    expect(w.find('[data-slot=calendar-week-number]').exists()).toBe(true)
    expect(w.find('[data-slot=calendar-year-select]').exists()).toBe(true)
  })

  it('returns to its initial value on form reset', async () => {
    const initial = { start: d(2024, 2, 1), end: d(2024, 2, 3) }
    const updates: unknown[] = []
    const w = track(mount({ render: () => h('form', [h(DateRangePicker, { ...attrs, clearable: true, 'onUpdate:modelValue': (v: unknown) => updates.push(v) })]) }, { attachTo: document.body }))
    const bare = track(mount({ render: () => h('form', [h(DateRangePicker, { ...attrs, presets: [{ label: 'A', range: initial }] })]) }, { attachTo: document.body }))
    await open(bare)
    await bare.find('[data-slot=date-range-picker-preset]').trigger('click')
    expect(trigger(bare).text()).toContain('Feb 1')
    ;(bare.element as HTMLFormElement).reset()
    ;(w.element as HTMLFormElement).reset()
    await new Promise((r) => setTimeout(r, 5))
    expect(trigger(bare).text()).toBe('Pick a date range')
    expect(updates).toEqual([])
  })
})
