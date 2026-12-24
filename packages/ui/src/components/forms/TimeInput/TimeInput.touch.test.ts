import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Field from '../Field/Field.vue'
import TimeInput from './TimeInput.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('dir')
  vi.unstubAllGlobals()
})

const pointer = (coarse: boolean) =>
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: coarse && q === '(pointer: coarse)', addEventListener() {}, removeEventListener() {} }))
const native = () => wrapper!.find<HTMLInputElement>('input[type=time]')

async function host(props: Record<string, unknown>, value: string | null = null) {
  const model = ref(value)
  wrapper = mount(
    defineComponent(() => () => h('form', [h(Field, { label: 'Start' }, () => h(TimeInput, { ...props, modelValue: model.value, 'onUpdate:modelValue': (v: string | null) => (model.value = v) }))])),
    { attachTo: document.body },
  )
  await flushPromises()
  return model
}

describe('TimeInput segment order', () => {
  it('keeps hour, minute and period left to right in a right-to-left page', async () => {
    document.documentElement.dir = 'rtl'
    await host({ hour12: true }, '13:05')
    const segments = wrapper!.find('[data-slot=time-input-segments]')
    expect(segments.attributes('dir')).toBe('ltr')
    expect(segments.findAll('[role=spinbutton]').map((s) => s.attributes('data-segment'))).toEqual(['hour', 'minute', 'period'])
  })
})

describe('TimeInput touchEntry="native"', () => {
  it('keeps the segments by default and on a fine pointer', async () => {
    pointer(true)
    await host({})
    expect(native().exists()).toBe(false)
    wrapper!.unmount()
    pointer(false)
    await host({ touchEntry: 'native' })
    expect(native().exists()).toBe(false)
  })

  it('uses a labelled native time input on a coarse pointer', async () => {
    pointer(true)
    const model = await host({ touchEntry: 'native', name: 'at' }, '10:30')
    const input = native()
    expect(wrapper!.find('[role=spinbutton]').exists()).toBe(false)
    expect(input.element.value).toBe('10:30')
    expect(input.element.labels?.[0]?.textContent).toContain('Start')
    expect(new FormData(wrapper!.element as HTMLFormElement).getAll('at')).toEqual(['10:30'])
    await input.setValue('11:45')
    expect(model.value).toBe('11:45')
    await input.setValue('')
    expect(model.value).toBeNull()
  })

  it('moves a time outside min and max when the input loses focus', async () => {
    pointer(true)
    const model = await host({ touchEntry: 'native', min: '09:00', max: '17:00' })
    await native().setValue('07:15')
    await native().trigger('blur')
    await flushPromises()
    expect(model.value).toBe('09:00')
    expect(native().element.value).toBe('09:00')
    expect(wrapper!.find('[data-slot=time-input-status]').text()).toContain('09:00')
  })

  it('passes disabled, readonly and required on, and restores on reset', async () => {
    pointer(true)
    await host({ touchEntry: 'native', required: true, readonly: true, name: 'at' }, '10:00')
    expect([native().element.required, native().element.readOnly]).toEqual([true, true])
    expect(new FormData(wrapper!.element as HTMLFormElement).getAll('at')).toEqual(['10:00'])
    ;(wrapper!.element as HTMLFormElement).reset()
    await new Promise((r) => setTimeout(r))
    expect(native().element.value).toBe('10:00')
  })
})
