import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import DatePicker from '../DatePicker/DatePicker.vue'
import DateRangePicker from '../DateRangePicker/DateRangePicker.vue'
import TimeRangePicker from '../TimeRangePicker/TimeRangePicker.vue'
import Calendar from './Calendar.vue'

let wrapper: VueWrapper | undefined
const before = process.env.TZ
beforeAll(() => (process.env.TZ = 'Europe/Warsaw'))
afterAll(() => {
  if (before === undefined) delete process.env.TZ
  else process.env.TZ = before
})
beforeEach(() => vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] }))
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  vi.useRealTimers()
})

const mounted = async (component: unknown, props: Record<string, unknown>, timeZone?: string) => {
  wrapper = mount(defineComponent(() => () => h(ConfigProvider, { timeZone }, () => h(component as never, props))), { attachTo: document.body })
  await vi.advanceTimersByTimeAsync(0)
  await flushPromises()
  return wrapper
}
const today = () => document.querySelector<HTMLElement>('[data-slot=calendar-day][data-today]')?.dataset.date
const pressed = () => document.querySelector('[data-slot=date-range-picker-preset][aria-pressed=true]')?.textContent?.trim()

describe('time zone of the calendar controls', () => {
  // 21:00 in Warsaw on 24 December is 25 December in Auckland.
  const NOW = new Date('2026-12-24T20:00:00Z')

  it.each([
    ['Calendar', Calendar, {}],
    ['DatePicker', DatePicker, { 'aria-label': 'Day', open: true }],
    ['DateRangePicker', DateRangePicker, { 'aria-label': 'Days', open: true }],
  ] as const)('%s takes today from the timeZone prop, then the provider, then the device', async (_, component, props) => {
    vi.setSystemTime(NOW)
    await mounted(component, props)
    expect(today()).toBe('2026-12-24')
    wrapper!.unmount()
    await mounted(component, props, 'Pacific/Auckland')
    expect(today()).toBe('2026-12-25')
    wrapper!.unmount()
    await mounted(component, { ...props, timeZone: 'America/New_York' }, 'Pacific/Auckland')
    expect(today()).toBe('2026-12-24')
    wrapper!.unmount()
    await mounted(component, { ...props, timeZone: 'Not/AZone' }, 'Pacific/Auckland')
    expect(today()).toBe('2026-12-25')
  })

  it('moves the today mark at midnight of the zone', async () => {
    vi.setSystemTime(new Date('2026-12-24T10:59:00Z')) // 23:59 in Auckland
    await mounted(Calendar, { timeZone: 'Pacific/Auckland' })
    expect(today()).toBe('2026-12-24')
    await vi.advanceTimersByTimeAsync(61_000)
    await flushPromises()
    expect(today()).toBe('2026-12-25')
  })

  it('TimeRangePicker marks today in the zone of its presets', async () => {
    vi.setSystemTime(NOW)
    await mounted(TimeRangePicker, { 'aria-label': 'Range', variant: 'inline', timeZone: 'Pacific/Auckland' })
    await wrapper!.find('[data-slot=time-range-picker-preset][data-preset=custom]').trigger('click')
    expect(today()).toBe('2026-12-25')
  })

  it('DateRangePicker reads the days of instants, values and presets in the zone', async () => {
    vi.setSystemTime(NOW)
    const range = { start: new Date('2025-12-31T23:50:00Z'), end: new Date('2025-12-31T23:55:00Z') }
    await mounted(DateRangePicker, { 'aria-label': 'Days', name: 'd', locale: 'en-US', timeZone: 'Europe/London', modelValue: range, presets: [{ label: 'Turn of year', range }] })
    expect(wrapper!.find('[data-slot=date-range-picker-value]').text()).toBe('Dec 31, 2025')
    expect([...document.querySelectorAll<HTMLInputElement>('[data-slot=picker-form-input]')].map((i) => i.value)).toEqual(['2025-12-31', '2025-12-31'])
    await wrapper!.find('[data-slot=date-range-picker-trigger]').trigger('click')
    expect(pressed()).toBe('Turn of year')
  })

  it('DatePicker reads the day of an instant in its own zone', async () => {
    await mounted(DatePicker, { 'aria-label': 'Day', locale: 'en-US', timeZone: 'Asia/Tokyo', modelValue: new Date('2025-12-31T23:50:00Z') })
    expect(wrapper!.find('[data-slot=date-picker-value]').text()).toBe('Jan 1, 2026')
  })

  it('leaves the popup direction to a right-to-left page and flips the arrow keys', async () => {
    document.documentElement.dir = 'rtl'
    vi.setSystemTime(NOW)
    await mounted(DatePicker, { 'aria-label': 'Day', open: true })
    expect(document.querySelector('[data-slot=date-picker-content]')!.closest('[dir]')).toBe(document.documentElement)
    const day = document.querySelector<HTMLElement>('[data-date="2026-12-24"]')!
    day.focus()
    day.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    await flushPromises()
    expect((document.activeElement as HTMLElement).dataset.date).toBe('2026-12-25')
    document.documentElement.removeAttribute('dir')
  })
})
