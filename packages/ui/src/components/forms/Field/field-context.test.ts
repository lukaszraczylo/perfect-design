import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, onErrorCaptured, ref } from 'vue'
import { configureStrictMode } from '../../../lib/contract'
import Field from './Field.vue'
import Input from '../Input/Input.vue'
import Fieldset from '../Fieldset/Fieldset.vue'
import FileDropzone from '../FileDropzone/FileDropzone.vue'
import PlanPicker from '../PlanPicker/PlanPicker.vue'
import PromptInput from '../PromptInput/PromptInput.vue'
import UsageEstimator from '../UsageEstimator/UsageEstimator.vue'

const dimensions = [
  { id: 'seats', label: 'Seats', unit: 'seats', max: 10, rate: 1 },
  { id: 'storage', label: 'Storage', unit: 'GB', max: 10, rate: 1 },
]
const plans = [{ id: 'a', name: 'Sample plan A', price: 1, yearlyPrice: 10 }]

async function strict(render: () => ReturnType<typeof h>) {
  const errors: string[] = []
  configureStrictMode('throw')
  const Catcher = defineComponent({
    setup(_, { slots }) {
      onErrorCaptured((e) => {
        errors.push((e as Error).message)
        return false
      })
      return () => slots.default?.()
    },
  })
  const w = mount({ render: () => h(Catcher, null, { default: render }) }, { attachTo: document.body })
  await nextTick()
  await flushPromises()
  configureStrictMode('off')
  return { w, errors }
}
const ids = () => Array.from(document.body.querySelectorAll('[id]'), (e) => e.id)
const duplicates = () => ids().filter((id, i, all) => all.indexOf(id) !== i)

describe('Field ids', () => {
  it('warns about two controls that share the field id, without an error', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { w, errors } = await strict(() => h(Field, { label: 'Name' }, { default: () => [h(Input), h(Input, { 'aria-label': 'Second' })] }))
    expect(errors).toEqual([])
    expect(warn.mock.calls.join()).toContain('one control')
    warn.mockRestore()
    w.unmount()
  })

  it.each([
    ['PlanPicker with its billing toggle', () => h(PlanPicker, { plans, showBillingToggle: true })],
    ['UsageEstimator', () => h(UsageEstimator, { dimensions })],
  ])('gives the id to one element inside %s', async (_name, control) => {
    const { w, errors } = await strict(() => h(Field, { label: 'Choice', error: 'Pick one', id: 'choice' }, { default: control }))
    expect(errors).toEqual([])
    expect(duplicates()).toEqual([])
    expect(document.querySelectorAll('[aria-invalid=true][data-slot^=segmented]')).toHaveLength(0)
    expect(document.getElementById('choice')!.getAttribute('data-slot')).toMatch(/plan-picker-group|usage-estimator/)
    w.unmount()
  })

  it('keeps the billing toggle out of the field', async () => {
    const { w } = await strict(() => h(Field, { label: 'Plan', error: 'Pick one' }, { default: () => h(PlanPicker, { plans, showBillingToggle: true }) }))
    const toggle = w.find('[data-slot=plan-picker-billing]')
    expect(toggle.attributes('aria-invalid')).toBeUndefined()
    expect(toggle.attributes('aria-describedby')).toBeUndefined()
    w.unmount()
  })
})

describe('Fieldset disabled reaches custom controls', () => {
  it('disables the dropzone and ignores a drop', async () => {
    const w = mount({ render: () => h(Fieldset, { legend: 'Files', disabled: true }, { default: () => h(FileDropzone) }) })
    expect(w.find('[data-slot=file-dropzone-area]').attributes('disabled')).toBeDefined()
    await w.find('[data-slot=file-dropzone-area]').trigger('drop', { dataTransfer: { files: [new File(['a'], 'a.txt')] } })
    expect(w.findComponent(FileDropzone).emitted('update:modelValue')).toBeUndefined()
  })

  it('is inherited by a nested fieldset', () => {
    const w = mount({ render: () => h(Fieldset, { legend: 'Outer', disabled: true }, { default: () => h(Fieldset, { legend: 'Inner' }, { default: () => h(Input, { 'aria-label': 'A' }) }) }) })
    expect(w.find('input').attributes('disabled')).toBeDefined()
  })
})

describe('Field native error', () => {
  const invalidWhileEmpty = () => {
    const original = Element.prototype.matches
    return vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
      return selector === ':user-invalid' ? (this as HTMLInputElement).value === '' : original.call(this, selector)
    })
  }

  it('clears when the parent fills the value', async () => {
    const spy = invalidWhileEmpty()
    const value = ref('')
    const w = mount({ render: () => h(Field, { label: 'Name' }, { default: () => h(Input, { modelValue: value.value, required: true }) }) })
    await w.find('input').trigger('invalid')
    await nextTick()
    w.find('input').element.value = ''
    value.value = 'filled'
    await flushPromises()
    expect(w.find('input').attributes('aria-invalid')).toBe('false')
    spy.mockRestore()
  })

  it('clears after a form reset', async () => {
    let bad = true
    const original = Element.prototype.matches
    const spy = vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
      return selector === ':user-invalid' ? bad : original.call(this, selector)
    })
    const w = mount({ render: () => h('form', [h(Field, { label: 'Name' }, { default: () => h(Input, { required: true }) })]) }, { attachTo: document.body })
    await w.find('input').trigger('invalid')
    await nextTick()
    expect(w.find('input').attributes('aria-invalid')).toBe('true')
    bad = false
    ;(w.element as HTMLFormElement).reset()
    await new Promise((r) => setTimeout(r))
    await flushPromises()
    expect(w.find('input').attributes('aria-invalid')).toBe('false')
    spy.mockRestore()
    w.unmount()
  })
})

describe('PromptInput in a required Field', () => {
  it('exposes the requirement', () => {
    const w = mount({ render: () => h(Field, { label: 'Prompt', required: true }, { default: () => h(PromptInput) }) })
    expect(w.find('textarea').attributes('aria-required')).toBe('true')
  })
})
