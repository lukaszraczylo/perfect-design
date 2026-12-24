import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import DateInput from './DateInput.vue'

let wrappers: VueWrapper[] = []
function track<T extends VueWrapper>(w: T): T {
  wrappers.push(w)
  return w
}
const attrs = { 'aria-label': 'When' }
const message = (w: VueWrapper) => w.find('[data-slot=date-input-message]').text()
const mountInput = (props: Record<string, unknown>) => track(mount(DateInput, { props, attrs, attachTo: document.body }))

afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
})

describe('DateInput: time ranges', () => {
  const night = { type: 'time', min: '22:00', max: '06:00' }
  it.each(['22:00', '23:00', '00:00', '06:00', '06:00:00'])('accepts %s in an overnight range', (modelValue) => {
    expect(message(mountInput({ ...night, modelValue }))).toBe('')
  })
  it.each(['06:01', '12:00', '21:59'])('rejects %s outside an overnight range', (modelValue) => {
    expect(message(mountInput({ ...night, modelValue }))).toBe('Must be on or after 22:00 or on or before 06:00')
  })
  it.each([
    ['time', '13:30:00', '13:30'],
    ['time', '13:30:00.000', '13:30'],
    ['datetime-local', '2024-05-01T13:30:00', '2024-05-01T13:30'],
  ])('%s: %s equals the limit %s', (type, modelValue, limit) => {
    expect(message(mountInput({ type, modelValue, max: limit, min: limit }))).toBe('')
  })
  it('still reports seconds past the limit', () => {
    expect(message(mountInput({ type: 'time', modelValue: '13:30:01', max: '13:30' }))).toBe('Must be on or before 13:30')
  })
})

describe('DateInput: labels and reset', () => {
  it('reads messages from the provider', () => {
    const w = track(mount(ConfigProvider, { props: { labels: { 'dateInput.min': 'Ab {min}' } }, slots: { default: () => h(DateInput, { ...attrs, min: '2024-05-02', modelValue: '2024-05-01' }) }, attachTo: document.body }))
    expect(message(w)).toBe('Ab 2024-05-02')
  })

  it.each([undefined, '2024-05-01'])('returns to %s on form reset', async (initial) => {
    const updates: unknown[] = []
    const w = track(mount({ render: () => h('form', [h(DateInput, { ...attrs, modelValue: initial, 'onUpdate:modelValue': (v: unknown) => updates.push(v) })]) }, { attachTo: document.body }))
    const input = w.find('input')
    if (initial === undefined) await input.setValue('2024-06-01')
    ;(w.element as HTMLFormElement).reset()
    await new Promise((r) => setTimeout(r, 5))
    expect(input.element.value).toBe(initial ?? '')
    expect(updates.at(-1)).toBe(initial === undefined ? '' : undefined)
  })
})
