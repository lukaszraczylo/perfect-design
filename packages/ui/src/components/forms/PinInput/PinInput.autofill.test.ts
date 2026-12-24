import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import PinInput from './PinInput.vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'

type W = ReturnType<typeof mount>
const cells = (w: W) => w.findAll('[data-slot=pin-input-cell]')
const values = (w: W) => cells(w).map((c) => (c.element as HTMLInputElement).value)
const make = (props: Record<string, unknown> = {}) => mount(PinInput, { props: { 'aria-label': 'Code', ...props }, attachTo: document.body })
/** Autofill writes the whole code into one cell and fires `input` without `data`. */
const autofill = async (w: W, index: number, text: string) => {
  const el = cells(w)[index]!.element as HTMLInputElement
  el.value = text
  el.dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}

describe('PinInput autofill', () => {
  it('spreads a code written into the first cell', async () => {
    const w = make({ type: 'number' })
    await autofill(w, 0, '123456')
    expect(values(w)).toEqual(['1', '2', '3', '4', '5', '6'])
    expect(w.emitted('update:modelValue')).toEqual([['123456']])
    expect(w.emitted('complete')).toEqual([['123456']])
    w.unmount()
  })

  it('spreads a short value from the cell it was written into, digits only', async () => {
    const w = make({ type: 'number', length: 4, modelValue: '9' })
    await w.setProps({ 'onUpdate:modelValue': (v: string) => w.setProps({ modelValue: v }) })
    await autofill(w, 1, '1-2')
    expect(values(w)).toEqual(['9', '1', '2', ''])
    w.unmount()
  })
})

describe('PinInput controlled and reset', () => {
  it('snaps back when the parent keeps the old code', async () => {
    const w = make({ length: 4, modelValue: '1' })
    await autofill(w, 0, '1234')
    expect(values(w)).toEqual(['1', '', '', ''])
    w.unmount()
  })

  it('keeps showing an untouched code after a reset', async () => {
    const w = mount({ render: () => h('form', [h(PinInput, { 'aria-label': 'C', length: 2, modelValue: '12' })]) }, { attachTo: document.body })
    ;(w.element as HTMLFormElement).reset()
    await new Promise((r) => setTimeout(r))
    await flushPromises()
    expect(values(w)).toEqual(['1', '2'])
    w.unmount()
  })

  it('restores the initial code on form reset', async () => {
    const Host = defineComponent({
      data: () => ({ v: '12' }),
      render() {
        return h('form', [h(PinInput, { 'aria-label': 'C', length: 4, modelValue: this.v, 'onUpdate:modelValue': (v: string) => (this.v = v) })])
      },
    })
    const w = mount(Host, { attachTo: document.body })
    await autofill(w, 0, '9876')
    ;(w.element as HTMLFormElement).reset()
    await new Promise((r) => setTimeout(r))
    await flushPromises()
    expect(w.vm.v).toBe('12')
    expect(values(w)).toEqual(['1', '2', '', ''])
    w.unmount()
  })
})

describe('PinInput cell names', () => {
  const names = (w: W) => cells(w).map((c) => c.attributes('aria-label'))

  it('keeps the English default and translates every part', () => {
    const w = make({ length: 2 })
    expect(names(w)).toEqual(['Character 1 of 2', 'Character 2 of 2'])
    const custom = make({ length: 2, type: 'number', labels: { cell: '{index}/{count} {label}', digit: 'Ziffer' } })
    expect(names(custom)).toEqual(['1/2 Ziffer', '2/2 Ziffer'])
    w.unmount()
    custom.unmount()
  })

  it('reads the ConfigProvider, and cellLabel wins over the noun', () => {
    const w = mount(
      defineComponent({ render: () => h(ConfigProvider, { labels: { 'pinInput.cell': '{label} {index} von {count}', 'pinInput.character': 'Zeichen' } }, { default: () => [h(PinInput, { 'aria-label': 'A', length: 1 }), h(PinInput, { 'aria-label': 'B', length: 1, cellLabel: 'Box' })] }) }),
    )
    expect(w.findAll('[data-slot=pin-input-cell]').map((c) => c.attributes('aria-label'))).toEqual(['Zeichen 1 von 1', 'Box 1 von 1'])
  })
})
