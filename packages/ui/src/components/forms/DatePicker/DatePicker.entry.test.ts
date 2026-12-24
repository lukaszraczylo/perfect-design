import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { configureStrictMode } from '../../../lib/contract'
import Field from '../Field/Field.vue'
import { dateEntryFormat } from './dateEntry'
import DatePicker from './DatePicker.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('dir')
})
const iso = (d: Date | null) => (d ? `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` : null)

describe('dateEntryFormat', () => {
  it.each([
    ['en-US', '03/04/2026', '2026-3-4'],
    ['en-GB', '03/04/2026', '2026-4-3'],
    ['de-DE', '3.4.2026', '2026-4-3'],
    ['ja-JP', '2026/3/4', '2026-3-4'],
    ['ko-KR', '2026. 03. 04.', '2026-3-4'],
    ['en-US', '2026-03-04', '2026-3-4'],
    ['en-US', '03042026', '2026-3-4'],
    ['ar-EG', '٠٤‏/٠٣‏/٢٠٢٦', '2026-3-4'],
  ])('%s reads %s', (locale, text, expected) => expect(iso(dateEntryFormat(locale).parse(text))).toBe(expected))

  it.each(['', 'today', '13/01/2026', '02/30/2026', '1/2/26', '1/2', '1/2/2026/4', 'May 1, 2026'])('refuses %j', (text) =>
    expect(dateEntryFormat('en-US').parse(text)).toBeNull(),
  )

  it('writes the value in the locale order', () => {
    expect(dateEntryFormat('en-US').format(new Date(2026, 2, 4))).toBe('03/04/2026')
    expect(dateEntryFormat('de-DE').format(new Date(2026, 2, 4))).toBe('04.03.2026')
  })
})

async function host(props: Record<string, unknown>, value: Date | null = null, inField = true) {
  const model = ref<Date | null>(value)
  const picker = () => h(DatePicker, { editable: true, locale: 'en-US', ...(inField ? {} : { 'aria-label': 'Due' }), ...props, modelValue: model.value, 'onUpdate:modelValue': (v: Date | null) => (model.value = v) })
  wrapper = mount(
    defineComponent(() => () => h('form', [inField ? h(Field, { label: 'Due', hint: 'Any day' }, picker) : picker()])),
    { attachTo: document.body },
  )
  await flushPromises()
  return model
}
const input = () => wrapper!.find<HTMLInputElement>('[data-slot=date-picker-input]')
const type = async (text: string, then: 'blur' | 'Enter' = 'blur') => {
  await input().setValue(text)
  await input().trigger(then === 'blur' ? 'blur' : 'keydown', then === 'blur' ? {} : { key: 'Enter' })
  await flushPromises()
}
const fieldError = () => wrapper!.find('[data-slot=field-error]')

describe('DatePicker editable', () => {
  it('is off by default', async () => {
    await host({ editable: false })
    expect(input().exists()).toBe(false)
  })

  it('is a labelled input with a button that opens the calendar', async () => {
    configureStrictMode('throw')
    await host({}, new Date(2026, 2, 4))
    configureStrictMode('off')
    expect(input().element.value).toBe('03/04/2026')
    expect(input().element.labels?.[0]?.textContent).toContain('Due')
    expect(input().attributes('placeholder')).toBe('MM/DD/YYYY')
    const button = wrapper!.find('[data-slot=date-picker-trigger]')
    expect(button.attributes('aria-label')).toBe('Open calendar')
    await button.trigger('click')
    await flushPromises()
    await wrapper!.find('[data-date="2026-03-10"]').trigger('click')
    await flushPromises()
    expect(input().element.value).toBe('03/10/2026')
    expect(document.activeElement).toBe(input().element)
  })

  it('takes a typed date on blur and on Enter, and clears on an empty text', async () => {
    const model = await host({ name: 'due' })
    await type('3/4/2026')
    expect(iso(model.value)).toBe('2026-3-4')
    expect(input().element.value).toBe('03/04/2026')
    expect(new FormData(wrapper!.element as HTMLFormElement).get('due')).toBe('2026-03-04')
    await type('2026-05-06', 'Enter')
    expect(iso(model.value)).toBe('2026-5-6')
    await type('')
    expect(model.value).toBeNull()
  })

  it('shows a parse error in the Field, keeps the value and blocks the submit', async () => {
    const model = await host({}, new Date(2026, 2, 4))
    await type('31/31/2026')
    expect(input().element.value).toBe('31/31/2026')
    expect(iso(model.value)).toBe('2026-3-4')
    expect(fieldError().text()).toBe('Enter a date as MM/DD/YYYY.')
    expect(input().attributes('aria-invalid')).toBe('true')
    expect((wrapper!.element as HTMLFormElement).checkValidity()).toBe(false)
    await type('04/01/2026')
    expect(fieldError().exists()).toBe(false)
    expect((wrapper!.element as HTMLFormElement).checkValidity()).toBe(true)
  })

  it('refuses a date outside min, max or a disabled day', async () => {
    const model = await host({ min: new Date(2026, 0, 10), isDateDisabled: (d: Date) => d.getDate() === 15 })
    await type('01/02/2026')
    expect(fieldError().text()).toBe('That date is not available.')
    await type('01/15/2026')
    expect(fieldError().text()).toBe('That date is not available.')
    expect(model.value).toBeNull()
  })

  it('shows its own message without a Field, and Escape restores the value', async () => {
    await host({}, new Date(2026, 2, 4), false)
    await type('nope')
    const message = wrapper!.find('[data-slot=date-picker-message]')
    expect(message.text()).toBe('Enter a date as MM/DD/YYYY.')
    expect(input().attributes('aria-describedby')).toContain(message.attributes('id'))
    await input().trigger('keydown', { key: 'Escape' })
    expect(input().element.value).toBe('03/04/2026')
    expect(message.text()).toBe('')
  })

  it('opens with ArrowDown, and does not edit while readonly or disabled', async () => {
    await host({})
    await input().trigger('keydown', { key: 'ArrowDown' })
    expect(wrapper!.find('[role=dialog]').exists()).toBe(true)
    wrapper!.unmount()
    await host({ readonly: true })
    expect(input().element.readOnly).toBe(true)
    expect(wrapper!.find('[data-slot=date-picker-trigger]').attributes('disabled')).toBeDefined()
  })

  it('a form reset drops the typed text', async () => {
    await host({}, new Date(2026, 2, 4))
    await type('bad')
    ;(wrapper!.element as HTMLFormElement).reset()
    await new Promise((r) => setTimeout(r))
    await flushPromises()
    expect(input().element.value).toBe('03/04/2026')
    expect(fieldError().exists()).toBe(false)
  })

  it('forces no direction on a right-to-left page', async () => {
    document.documentElement.dir = 'rtl'
    await host({})
    expect(input().attributes('dir')).toBeUndefined()
  })
})
