import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { configureStrictMode } from '../../../lib/contract'
import Field from '../Field/Field.vue'
import MaskedInput from './MaskedInput.vue'
import { applyMask, caretAfter, parseMask, readMask } from './mask'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  configureStrictMode('off')
})

const make = (props: Record<string, unknown> = {}) => {
  wrapper = mount(MaskedInput, { props: { mask: '##-##', ...props }, attrs: { 'aria-label': 'Code' }, attachTo: document.body })
  return wrapper.find<HTMLInputElement>('input[data-slot=masked-input]')
}
/** The browser's edit: new text and caret, then the `input` event. */
async function edit(input: ReturnType<typeof make>, text: string, caret = text.length, inputType = 'insertText') {
  input.element.focus()
  input.element.value = text
  input.element.setSelectionRange(caret, caret)
  input.element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType }))
  await flushPromises()
}
const lastRaw = () => wrapper!.emitted('update:modelValue')?.at(-1)?.[0]

describe('mask maths', () => {
  const date = parseMask('##/##')
  it('formats raw characters and drops the ones that do not fit', () => {
    expect(applyMask('1x234', date)).toEqual({ raw: '1234', shown: '12/34', complete: true })
    expect(applyMask('12', date).shown).toBe('12')
    expect(applyMask('', date)).toEqual({ raw: '', shown: '', complete: false })
    expect(applyMask('1', parseMask('(#)')).shown).toBe('(1)')
    expect(applyMask('ab1', parseMask('A*#')).raw).toBe('ab1')
    expect(applyMask('5', parseMask('\\##')).shown).toBe('#5')
  })
  it('reads text with or without the literals', () => {
    expect(readMask('12/34', date)).toBe('1234')
    expect(readMask('12 34', date)).toBe('1234')
    expect(readMask('+48 123', parseMask('+48 ###'))).toBe('123')
  })
  it('finds the caret after a number of raw characters', () => {
    expect(caretAfter('(12', parseMask('(##)'), 0)).toBe(1)
    expect(caretAfter('12/3', date, 2)).toBe(2)
    expect(caretAfter('12/3', date, 3)).toBe(4)
  })
})

describe('MaskedInput', () => {
  it('shows the mask and emits the raw value, the shown value and complete', async () => {
    const input = make()
    await edit(input, '123')
    expect(input.element.value).toBe('12-3')
    expect(lastRaw()).toBe('123')
    expect(wrapper!.emitted('update:masked')!.at(-1)).toEqual(['12-3'])
    expect(wrapper!.emitted('complete')).toBeUndefined()
    await edit(input, '12-34')
    expect(wrapper!.emitted('complete')).toEqual([['1234']])
  })

  it('formats a raw model value and follows it', async () => {
    const input = make({ modelValue: '1234' })
    expect(input.element.value).toBe('12-34')
    await wrapper!.setProps({ modelValue: null })
    expect(input.element.value).toBe('')
  })

  it('rejects characters that do not fit, without emitting', async () => {
    const input = make()
    await edit(input, 'x')
    expect(input.element.value).toBe('')
    expect(wrapper!.emitted('update:modelValue')).toBeUndefined()
  })

  it('takes a paste with other separators', async () => {
    const input = make()
    await edit(input, '98 76', 5, 'insertFromPaste')
    expect(input.element.value).toBe('98-76')
  })

  it('keeps the caret where the edit was', async () => {
    const input = make({ defaultValue: '1234' })
    await edit(input, '152-34', 2)
    expect(input.element.value).toBe('15-23')
    expect(input.element.selectionStart).toBe(2)
  })

  it('deletes through a literal with Backspace and Delete', async () => {
    const input = make({ defaultValue: '123' })
    await edit(input, '123', 2, 'deleteContentBackward')
    expect(input.element.value).toBe('13')
    expect(input.element.selectionStart).toBe(1)
    wrapper!.unmount()
    const forward = make({ defaultValue: '123' })
    await edit(forward, '123', 2, 'deleteContentForward')
    expect(forward.element.value).toBe('12')
  })

  it('leaves an IME composition alone until it ends', async () => {
    const input = make()
    input.element.value = 'x'
    input.element.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }))
    expect(input.element.value).toBe('x')
    input.element.value = '12'
    await input.trigger('compositionend')
    expect(lastRaw()).toBe('12')
  })

  it('shows the model again when the parent rejects the change', async () => {
    const input = make({ modelValue: '1' })
    await edit(input, '12')
    await flushPromises()
    expect(input.element.value).toBe('1')
  })

  it('posts the raw value, or the shown one, under name', async () => {
    for (const [submit, wanted] of [[undefined, '1234'], ['masked', '12-34']] as const) {
      wrapper = mount(defineComponent(() => () => h('form', [h(MaskedInput, { mask: '##-##', name: 'code', submit, defaultValue: '1234', 'aria-label': 'Code' })])), { attachTo: document.body })
      expect([...new FormData(wrapper.element as HTMLFormElement)]).toEqual([['code', wanted]])
      wrapper.unmount()
    }
  })

  it('puts the starting value back on form reset', async () => {
    const model = ref('12')
    wrapper = mount(
      defineComponent(() => () => h('form', [h(MaskedInput, { mask: '##-##', name: 'c', modelValue: model.value, 'onUpdate:modelValue': (v: string) => (model.value = v), 'aria-label': 'Code' })])),
      { attachTo: document.body },
    )
    const input = wrapper.find<HTMLInputElement>('input[data-slot=masked-input]')
    await edit(input, '1234')
    ;(wrapper.element as HTMLFormElement).reset()
    await new Promise((r) => setTimeout(r, 5))
    await flushPromises()
    expect(model.value).toBe('12')
    expect(input.element.value).toBe('12')
  })

  it('blocks submit while the value is incomplete, not while empty', async () => {
    const input = make()
    expect(input.element.validity.valid).toBe(true)
    await edit(input, '12')
    expect(input.element.validationMessage).toBe('Enter the whole value')
    await edit(input, '1234')
    expect(input.element.validity.valid).toBe(true)
  })

  it('wires into a Field', async () => {
    wrapper = mount(
      defineComponent(() => () => h(Field, { label: 'Code', hint: 'Four digits', required: true }, { default: () => h(MaskedInput, { mask: '####' }) })),
      { attachTo: document.body },
    )
    await flushPromises()
    const input = wrapper.find<HTMLInputElement>('input[data-slot=masked-input]')
    expect(wrapper.find('label').attributes('for')).toBe(input.attributes('id'))
    expect(input.attributes('aria-describedby')).toBeTruthy()
    expect(input.element.required).toBe(true)
  })

  it('opens a numeric keyboard for a digits-only mask and lets attributes win', () => {
    expect(make().attributes('inputmode')).toBe('numeric')
    wrapper!.unmount()
    expect(make({ mask: 'AA-##' }).attributes('inputmode')).toBeUndefined()
  })

  it('merges class and draws a status icon', () => {
    const input = make({ class: 'w-32', status: 'error' })
    expect(input.classes()).toContain('w-32')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(wrapper!.find('[data-slot=field-status]').exists()).toBe(true)
  })

  it('does not change when disabled or readonly', async () => {
    for (const props of [{ disabled: true }, { readonly: true }]) {
      const input = make(props)
      expect(input.element.disabled || input.element.readOnly).toBe(true)
      wrapper!.unmount()
    }
  })

  it('requires an accessible name and a mask with a slot', async () => {
    configureStrictMode('throw')
    const errors: unknown[] = []
    for (const [props, attrs] of [
      [{ mask: '##' }, {}],
      [{ mask: '--' }, { 'aria-label': 'Code' }],
    ] as const) {
      wrapper = mount(MaskedInput, { props, attrs, attachTo: document.body, global: { config: { errorHandler: (e) => errors.push(e) } } })
      await flushPromises()
      wrapper.unmount()
    }
    expect(errors.map((e) => (e as Error).name)).toEqual(['ContractError', 'ContractError'])
  })
})
