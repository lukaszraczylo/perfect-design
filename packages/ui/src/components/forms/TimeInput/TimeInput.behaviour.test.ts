import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import TimeInput from './TimeInput.vue'

let wrappers: VueWrapper[] = []
function track<T extends VueWrapper>(w: T): T {
  wrappers.push(w)
  return w
}
const attrs = { 'aria-label': 'Start' }
const mountTime = (props: Record<string, unknown> = {}) => track(mount(TimeInput, { props, attrs, attachTo: document.body }))
const seg = (w: VueWrapper, s: string) => w.find(`[data-segment=${s}]`)
const key = (w: VueWrapper, s: string, k: string) => seg(w, s).trigger('keydown', { key: k })
const emitted = (w: VueWrapper) => w.emitted('update:modelValue')?.map((e) => e[0])
const tick = () => new Promise((r) => setTimeout(r, 5))

afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
})

describe('TimeInput: typing with bounds', () => {
  it('clamps only when the typed number is complete', async () => {
    const w = mountTime({ modelValue: '10:30', min: '09:00' })
    await key(w, 'hour', '1')
    expect(emitted(w)).toBeUndefined()
    await key(w, 'hour', '4')
    expect(emitted(w)).toEqual(['14:30'])
  })
  it.each([
    ['blur', (w: VueWrapper) => seg(w, 'hour').trigger('blur')],
    ['Enter', (w: VueWrapper) => key(w, 'hour', 'Enter')],
    ['an arrow to the next segment', (w: VueWrapper) => key(w, 'hour', 'ArrowRight')],
  ])('commits an unfinished number on %s', async (_name, leave) => {
    const w = mountTime({ modelValue: '10:30', min: '09:00' })
    await key(w, 'hour', '1')
    await leave(w)
    expect(emitted(w)).toEqual(['09:00'])
  })
})

describe('TimeInput: controlled and forms', () => {
  it('shows the prop again when the parent rejects a change', async () => {
    const w = mountTime({ modelValue: '10:00', 'onUpdate:modelValue': () => {} })
    await key(w, 'hour', 'ArrowUp')
    await nextTick()
    expect(seg(w, 'hour').text()).toBe('10')
  })

  it('blocks native submit while required and empty', async () => {
    const w = track(mount({ render: () => h('form', [h(TimeInput, { ...attrs, name: 'at', required: true })]) }, { attachTo: document.body }))
    const form = w.element as HTMLFormElement
    expect(form.checkValidity()).toBe(false)
    expect(document.activeElement).toBe(seg(w, 'hour').element)
    await key(w, 'hour', 'ArrowUp')
    expect(form.checkValidity()).toBe(true)
    expect(new FormData(form).get('at')).toBe('00:00')
  })

  it('returns to its initial value on form reset', async () => {
    const updates: unknown[] = []
    const w = track(mount({ render: () => h('form', [h(TimeInput, { ...attrs, 'onUpdate:modelValue': (v: unknown) => updates.push(v) })]) }, { attachTo: document.body }))
    await key(w, 'hour', 'ArrowUp')
    ;(w.element as HTMLFormElement).reset()
    await tick()
    expect(seg(w, 'hour').text()).toBe('--')
    expect(updates).toEqual(['00:00', null])
  })
})

describe('TimeInput: translated text', () => {
  const labels = { 'timeInput.hours': 'Stunden', 'timeInput.minutes': 'Minuten', 'timeInput.period': 'Tageshälfte', 'timeInput.empty': 'Leer', 'timeInput.am': 'vorm.', 'timeInput.pm': 'nachm.', 'timeInput.adjusted': 'Angepasst auf' }
  it('reads the provider', async () => {
    const w = track(mount(ConfigProvider, { props: { labels }, slots: { default: () => h(TimeInput, { ...attrs, hour12: true, max: '11:00' }) }, attachTo: document.body }))
    expect([seg(w, 'hour'), seg(w, 'minute'), seg(w, 'period')].map((s) => s.attributes('aria-label'))).toEqual(['Stunden', 'Minuten', 'Tageshälfte'])
    expect(seg(w, 'hour').attributes('aria-valuetext')).toBe('Leer')
    expect(seg(w, 'period').text()).toBe('vorm.')
    await key(w, 'period', 'End')
    await key(w, 'hour', 'ArrowUp')
    await nextTick()
    expect(w.find('[data-slot=time-input-status]').text()).toContain('Angepasst auf')
  })
  it('lets a prop beat the labels prop', () => {
    const w = mountTime({ hourLabel: 'Prop', labels: { hours: 'Obj', minutes: 'Obj minutes' } })
    expect(seg(w, 'hour').attributes('aria-label')).toBe('Prop')
    expect(seg(w, 'minute').attributes('aria-label')).toBe('Obj minutes')
  })
})
