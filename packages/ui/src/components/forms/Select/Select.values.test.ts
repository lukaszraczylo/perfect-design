import { flushPromises, mount } from '@vue/test-utils'
import { SelectRoot } from 'reka-ui'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '.'
import Field from '../Field/Field.vue'
import { configureStrictMode } from '../../../lib/contract'

afterEach(() => {
  configureStrictMode('off')
  document.documentElement.dir = ''
  document.body.innerHTML = ''
})

const components = { Field, Select, SelectContent, SelectItem, SelectTrigger, SelectValue }
const select = (attrs: string, trigger = 'aria-label="S"') =>
  `<Select name="s" ${attrs}><SelectTrigger ${trigger}><SelectValue /></SelectTrigger><SelectContent><SelectItem :value="0">Zero</SelectItem><SelectItem :value="7">Seven</SelectItem></SelectContent></Select>`

async function reset(form: HTMLFormElement) {
  form.reset()
  await new Promise((r) => setTimeout(r, 10))
  await flushPromises()
  await nextTick()
}

describe('Select with numbers', () => {
  it('shows, emits, submits and resets them', async () => {
    configureStrictMode('throw')
    const errors: unknown[] = []
    const w = mount(
      { components, data: (): { v: number } => ({ v: 0 }), template: `<form>${select('v-model="v" required')}</form>` },
      { attachTo: document.body, global: { config: { errorHandler: (e) => errors.push(e) } } },
    )
    await flushPromises()
    const form = w.element as HTMLFormElement
    expect(w.find('[data-slot="select-value"]').text()).toBe('Zero')
    expect(form.querySelector('[data-slot="required-proxy"]')).toBeNull()
    w.findComponent(SelectRoot).vm.$emit('update:modelValue', 7)
    await flushPromises()
    expect((w.vm as unknown as { v: unknown }).v).toBe(7)
    await reset(form)
    expect((w.vm as unknown as { v: unknown }).v).toBe(0)
    expect(new FormData(form).get('s')).toBe('0')
    expect(errors).toEqual([])
    w.unmount()
  })

  it('emits null when a reset empties a numeric selection', async () => {
    const w = mount({ components, data: (): { v: number | null } => ({ v: null }), template: `<form>${select('v-model="v"')}</form>` }, { attachTo: document.body })
    await flushPromises()
    w.findComponent(SelectRoot).vm.$emit('update:modelValue', 7)
    await flushPromises()
    await reset(w.element as HTMLFormElement)
    expect((w.vm as unknown as { v: unknown }).v).toBeNull()
    w.unmount()
  })
})

describe('Select required inside a Field', () => {
  it('shows the message after a failed submit and drops it after a pick', async () => {
    const w = mount({ components, template: `<form><Field label="S" required>${select('', '')}</Field></form>` }, { attachTo: document.body })
    await flushPromises()
    ;(w.element as HTMLFormElement).checkValidity()
    await flushPromises()
    expect(w.find('[data-slot="field-error"]').exists()).toBe(true)
    w.findComponent(SelectRoot).vm.$emit('update:modelValue', 7)
    await flushPromises()
    expect(w.find('[data-slot="field-error"]').exists()).toBe(false)
    w.unmount()
  })
})

describe('Select reading direction', () => {
  it.each([
    ['rtl', 'rtl'],
    ['', 'ltr'],
  ])('follows a "%s" page, also in the portalled list', async (page, expected) => {
    document.documentElement.dir = page
    const w = mount({ components, template: select('open') }, { attachTo: document.body })
    await flushPromises()
    expect(document.querySelector('[data-slot="select-trigger"]')!.getAttribute('dir')).toBe(expected)
    expect(document.querySelector('[data-slot="select-content"]')!.closest('[dir]')!.getAttribute('dir')).toBe(expected)
    w.unmount()
  })
})
