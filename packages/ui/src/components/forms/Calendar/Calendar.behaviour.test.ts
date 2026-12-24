import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import Calendar from './Calendar.vue'
import { createDate } from './dateMath'

const d = (y: number, m: number, day: number) => createDate(y, m - 1, day)
let wrappers: VueWrapper[] = []
function mountCal(props: Record<string, unknown> = {}) {
  const w = mount(Calendar, { props: { locale: 'en-US', weekStart: 0, month: d(2024, 2, 1), ...props }, attachTo: document.body })
  wrappers.push(w)
  return w
}
const heading = (w: VueWrapper) => w.findAll('[data-slot=calendar-heading]').map((e) => e.text())
const select = (w: VueWrapper, part: 'month' | 'year', i = 0) => w.findAll<HTMLSelectElement>(`[data-slot=calendar-${part}-select]`)[i]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2024, 1, 15, 10, 30))
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  vi.useRealTimers()
  document.body.innerHTML = ''
})

describe('Calendar: focus and keys', () => {
  it.each(['calendar-prev', 'calendar-next'])('keeps focus on %s after it changes the month', async (slot) => {
    const w = mountCal()
    const button = w.find(`[data-slot=${slot}]`)
    ;(button.element as HTMLElement).focus()
    await button.trigger('click')
    expect(w.find(`[data-slot=${slot}]`).element).toBe(button.element)
    expect(document.activeElement).toBe(button.element)
  })

  it.each(['altKey', 'ctrlKey', 'metaKey'])('leaves arrow keys with %s to the browser', (modifier) => {
    const w = mountCal({ modelValue: d(2024, 2, 10) })
    const event = new KeyboardEvent('keydown', { key: 'ArrowLeft', [modifier]: true, bubbles: true, cancelable: true })
    w.find('[data-date="2024-02-10"]').element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
  })
})

describe('Calendar: Gregorian names', () => {
  it.each(['fa-IR', 'ar-SA', 'en-US-u-ca-hebrew'])('%s labels the Gregorian grid with Gregorian dates', (locale) => {
    const w = mountCal({ locale })
    const gregory = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...o, calendar: 'gregory' }).format(d(2024, 2, 29))
    expect(heading(w)).toEqual([gregory({ month: 'long', year: 'numeric' })])
    expect(w.find('[data-date="2024-02-29"]').attributes('aria-label')).toBe(gregory({ weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }))
  })
  it('keeps a month-aligned calendar such as the Thai Buddhist one', () => {
    expect(heading(mountCal({ locale: 'th-TH' }))[0]).toContain('2567')
  })
})

describe('Calendar: translated labels', () => {
  const labels = { 'calendar.previous': 'Zurück', 'calendar.next': 'Weiter', 'calendar.rangeStart': 'Start {date}', 'calendar.week': 'Woche', 'calendar.weekShort': 'KW' }
  function mountProvided(props: Record<string, unknown> = {}) {
    const w = mount(ConfigProvider, { props: { labels }, slots: { default: () => h(Calendar, { month: d(2024, 2, 1), weekNumbers: true, mode: 'range', ...props }) }, attachTo: document.body })
    wrappers.push(w)
    return w
  }
  it('reads the provider', async () => {
    const w = mountProvided()
    expect(w.find('[data-slot=calendar-prev]').attributes('aria-label')).toBe('Zurück')
    expect(w.find('[data-slot=calendar-next]').attributes('aria-label')).toBe('Weiter')
    expect(w.find('[data-slot=calendar-week-header]').text()).toBe('KW')
    expect(w.find('[data-slot=calendar-week-header]').attributes('aria-label')).toBe('Woche')
    await w.find('[data-date="2024-02-10"]').trigger('click')
    expect(w.find('[data-slot=calendar-status]').text()).toMatch(/^Start /)
  })
  it('lets a prop beat the labels prop, and the labels prop beat the provider', () => {
    const w = mountProvided({ prevLabel: 'Prop', labels: { previous: 'Obj', next: 'Obj next' } })
    expect(w.find('[data-slot=calendar-prev]').attributes('aria-label')).toBe('Prop')
    expect(w.find('[data-slot=calendar-next]').attributes('aria-label')).toBe('Obj next')
  })
})

describe('Calendar: captionLayout="dropdown"', () => {
  it('shows a plain heading by default', () => {
    expect(mountCal().find('select').exists()).toBe(false)
  })
  it('jumps to a month and a year', async () => {
    const w = mountCal({ captionLayout: 'dropdown' })
    expect(select(w, 'month').attributes('aria-label')).toBe('Month')
    expect(select(w, 'year').attributes('aria-label')).toBe('Year')
    expect(select(w, 'month').element.value).toBe('1')
    expect(select(w, 'year').element.value).toBe('2024')
    ;(select(w, 'year').element as HTMLElement).focus()
    const year = select(w, 'year').element
    await select(w, 'year').setValue('1984')
    expect(document.activeElement).toBe(year)
    await select(w, 'month').setValue('6')
    expect(w.find('[data-date="1984-07-15"]').exists()).toBe(true)
    expect(w.emitted('update:month')!.at(-1)![0]).toEqual(d(1984, 7, 1))
    expect(w.find('table').attributes('aria-label')).toContain('1984')
  })
  it('offers only the years and months inside min and max', () => {
    const w = mountCal({ captionLayout: 'dropdown', min: d(2022, 3, 5), max: d(2024, 4, 1) })
    expect(select(w, 'year').findAll('option').map((o) => o.element.value)).toEqual(['2022', '2023', '2024'])
    const disabled = select(w, 'month').findAll('option').filter((o) => o.element.disabled).map((o) => o.element.value)
    expect(disabled).toEqual(['4', '5', '6', '7', '8', '9', '10', '11'])
  })
  it('clamps a jump that lands outside the bounds', async () => {
    const w = mountCal({ captionLayout: 'dropdown', min: d(2022, 3, 5), max: d(2024, 4, 1) })
    await select(w, 'year').setValue('2022')
    expect(select(w, 'month').element.value).toBe('2')
  })
  it('keeps the chosen month in the column it was chosen in', async () => {
    const w = mountCal({ captionLayout: 'dropdown', numberOfMonths: 2 })
    await select(w, 'month', 1).setValue('7')
    expect([select(w, 'month', 0).element.value, select(w, 'month', 1).element.value]).toEqual(['6', '7'])
  })
  it('disables the selects with the calendar and drops them without a heading', async () => {
    const w = mountCal({ captionLayout: 'dropdown', disabled: true })
    expect(select(w, 'month').element.disabled).toBe(true)
    await w.setProps({ showHeading: false })
    await nextTick()
    expect(w.find('select').exists()).toBe(false)
  })
})

describe('Calendar: forced colors', () => {
  it('fills the selected day with the system highlight and keeps a focus outline', () => {
    const classes = mountCal({ modelValue: d(2024, 2, 10) }).find('[data-date="2024-02-10"]').classes()
    for (const name of ['forced-color-adjust-none', 'bg-[Highlight]', 'text-[HighlightText]', 'hover:bg-[Highlight]']) {
      expect(classes).toContain(`forced-colors:data-[selected]:${name}`)
    }
    expect(classes).toContain('forced-colors:data-[selected]:focus-visible:outline-[Highlight]')
  })
})
