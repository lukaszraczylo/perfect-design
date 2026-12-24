import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import TimeInput from '../TimeInput/TimeInput.vue'
import TimeRangePicker from './TimeRangePicker.vue'
import type { TimeRangeValue } from './timeRange'

const utc = (y: number, m: number, d: number, h = 0, mi = 0, s = 0, ms = 0) => new Date(Date.UTC(y, m - 1, d, h, mi, s, ms)).toISOString()
const NOW = utc(2024, 5, 15, 12, 30)
let wrappers: VueWrapper[] = []
function track<T extends VueWrapper>(w: T): T {
  wrappers.push(w)
  return w
}
const attrs = { 'aria-label': 'Range' }
const mountPicker = (props: Record<string, unknown> = {}) => track(mount(TimeRangePicker, { props: { locale: 'en-US', now: NOW, ...props }, attrs, attachTo: document.body }))
const preset = (w: VueWrapper, id: string) => w.find(`[data-preset="${id}"]`)
const last = (w: VueWrapper) => w.emitted('update:modelValue')!.at(-1)![0] as TimeRangeValue | null
const day = (w: VueWrapper, date: string) => w.find(`[data-date="${date}"]`)
async function pickDays(w: VueWrapper, from: string, to: string) {
  await day(w, from).trigger('click')
  await day(w, to).trigger('click')
  await w.find('[data-slot=time-range-picker-apply]').trigger('click')
}

afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('TimeRangePicker: max in the past of now', () => {
  const max = utc(2024, 5, 15, 12, 29)
  it('disables presets that end after max by default', () => {
    expect(preset(mountPicker({ variant: 'inline', max }), 'last-1-hour').attributes('disabled')).toBeDefined()
  })
  it('clampPresets ends them at max', async () => {
    const w = mountPicker({ variant: 'inline', max, clampPresets: true })
    await preset(w, 'last-1-hour').trigger('click')
    expect(last(w)).toEqual({ from: utc(2024, 5, 15, 11, 30), to: max })
  })
  it('clampPresets keeps a preset disabled when it starts at or after max', () => {
    const w = mountPicker({ variant: 'inline', max: utc(2024, 5, 14), clampPresets: true })
    expect(preset(w, 'last-1-hour').attributes('disabled')).toBeDefined()
  })
})

describe('TimeRangePicker: end of day', () => {
  const value = { from: utc(2024, 5, 1, 10), to: utc(2024, 5, 1, 11) }
  async function pickCustom(props: Record<string, unknown>) {
    const w = mountPicker({ variant: 'inline', ...props })
    await preset(w, 'custom').trigger('click')
    await pickDays(w, '2024-05-02', '2024-05-03')
    return last(w)!.to
  }
  it('ends a calendar pick at 23:59:00 by default', async () => {
    expect(await pickCustom({})).toBe(utc(2024, 5, 3, 23, 59))
  })
  it('endOfDay keeps the last minute', async () => {
    expect(await pickCustom({ endOfDay: true })).toBe(utc(2024, 5, 3, 23, 59, 59, 999))
  })
  it('endOfDay leaves an unedited end as it was', async () => {
    const w = mountPicker({ variant: 'inline', endOfDay: true, modelValue: { from: value.from, to: utc(2024, 5, 1, 23, 59, 0) } })
    await w.find('[data-slot=time-range-picker-apply]').trigger('click')
    expect(last(w)!.to).toBe(utc(2024, 5, 1, 23, 59, 0))
  })
})

describe('TimeRangePicker: coarse pointers', () => {
  it('uses native time inputs so a phone shows a keyboard', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: coarse)', media: query, addEventListener() {}, removeEventListener() {} }))
    const w = mountPicker({ variant: 'inline' })
    await preset(w, 'custom').trigger('click')
    const times = w.findAll<HTMLInputElement>('input[type=time]')
    expect(times.map((t) => t.attributes('aria-label'))).toEqual(['From time', 'To time'])
    expect(w.findComponent(TimeInput).exists()).toBe(false)
    await w.findAll('input[type=date]')[0].setValue('2024-05-01')
    await w.findAll('input[type=date]')[1].setValue('2024-05-01')
    await times[0].setValue('08:15')
    await times[1].setValue('09:45')
    await w.find('[data-slot=time-range-picker-apply]').trigger('click')
    expect(last(w)).toEqual({ from: utc(2024, 5, 1, 8, 15), to: utc(2024, 5, 1, 9, 45) })
  })
  it('keeps the segmented fields on fine pointers', async () => {
    const w = mountPicker({ variant: 'inline' })
    await preset(w, 'custom').trigger('click')
    expect(w.findAllComponents(TimeInput)).toHaveLength(2)
  })
})

describe('TimeRangePicker: translated text', () => {
  const labels = {
    'timeRangePicker.placeholder': 'Zeitraum',
    'timeRangePicker.presets': 'Vorlagen',
    'timeRangePicker.from': 'Von',
    'timeRangePicker.to': 'Bis',
    'timeRangePicker.date': 'Datum',
    'timeRangePicker.time': 'Zeit',
    'timeRangePicker.apply': 'Anwenden',
    'timeRangePicker.zone': 'Zeiten in {zone}',
    'timeRangePicker.custom': 'Eigener',
    'timeRangePicker.incomplete': 'Unvollständig',
    'calendar.previous': 'Zurück',
    'timeInput.hours': 'Stunden',
  }
  it('reads the provider', async () => {
    const w = track(mount(ConfigProvider, { props: { labels }, slots: { default: () => h(TimeRangePicker, { ...attrs, variant: 'inline' }) }, attachTo: document.body }))
    await flushPromises()
    expect(w.text()).toContain('Zeitraum')
    expect(w.find('[data-slot=time-range-picker-presets]').attributes('aria-label')).toBe('Vorlagen')
    expect(preset(w, 'custom').text()).toBe('Eigener')
    await preset(w, 'custom').trigger('click')
    expect(w.findAll('legend').map((l) => l.text())).toEqual(['Von', 'Bis'])
    expect(w.find('input[type=date]').attributes('aria-label')).toBe('Von Datum')
    expect(w.find('[data-slot=time-range-picker-apply]').text()).toBe('Anwenden')
    expect(w.find('[data-slot=time-range-picker-zone]').text()).toBe('Zeiten in UTC')
    expect(w.find('[data-slot=calendar-prev]').attributes('aria-label')).toBe('Zurück')
    expect(w.find('[data-segment=hour]').attributes('aria-label')).toBe('Stunden')
    await w.find('[data-slot=time-range-picker-apply]').trigger('click')
    expect(w.find('[data-slot=time-range-picker-draft-message]').text()).toBe('Unvollständig')
  })
  it('forwards calendarLabels and timeInputLabels', async () => {
    const w = mountPicker({ variant: 'inline', calendarLabels: { next: 'Fwd' }, timeInputLabels: { minutes: 'Mins' } })
    await preset(w, 'custom').trigger('click')
    expect(w.find('[data-slot=calendar-next]').attributes('aria-label')).toBe('Fwd')
    expect(w.find('[data-segment=minute]').attributes('aria-label')).toBe('Mins')
  })
})

describe('TimeRangePicker: form reset', () => {
  beforeEach(() => vi.stubGlobal('matchMedia', (media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {} })))
  it('returns to its initial value and emits it', async () => {
    const initial = { from: utc(2024, 5, 1, 10), to: utc(2024, 5, 1, 11) }
    const updates: unknown[] = []
    const w = track(
      mount({ render: () => h('form', [h(TimeRangePicker, { ...attrs, variant: 'inline', now: NOW, 'onUpdate:modelValue': (v: unknown) => updates.push(v) })]) }, { attachTo: document.body }),
    )
    await preset(w, 'last-1-hour').trigger('click')
    ;(w.element as HTMLFormElement).reset()
    await new Promise((r) => setTimeout(r, 5))
    expect(updates.at(-1)).toBeNull()
    expect(w.find('[data-slot=time-range-picker-summary]').attributes('data-placeholder')).toBe('')
    expect(updates).not.toContainEqual(initial)
  })
})
