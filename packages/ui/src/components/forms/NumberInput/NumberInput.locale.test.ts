import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import NumberInput from './NumberInput.vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'

type W = ReturnType<typeof mount>
const input = (w: W) => w.find('input')
const val = (w: W) => (input(w).element as HTMLInputElement).value
const emitted = (w: W) => w.findComponent(NumberInput).emitted('update:modelValue') ?? []
const type = async (w: W, text: string) => {
  await input(w).setValue(text)
  await input(w).trigger('blur')
  await flushPromises()
}
const make = (props: Record<string, unknown> = {}) => mount(NumberInput, { props: { 'aria-label': 'Amount', ...props } })

describe('NumberInput without a locale', () => {
  it.each(['1,000', '12,345', '-1,250'])('refuses the ambiguous %s instead of reading a decimal', async (text) => {
    const w = make({ modelValue: 7 })
    await w.setProps({ 'onUpdate:modelValue': (v: number | null) => w.setProps({ modelValue: v }) })
    await type(w, text)
    expect(val(w)).toBe('7')
    expect(emitted(w)).toHaveLength(0)
    expect(w.find('[data-slot=number-input-status]').text()).toContain('Not a number')
  })

  it.each([
    ['12,5', 12.5],
    ['0,125', 0.125],
    [',5', 0.5],
  ])('still reads %s as a decimal', async (text, n) => {
    const w = make()
    await type(w, text)
    expect(emitted(w).at(-1)).toEqual([n])
  })
})

describe('NumberInput with a locale', () => {
  it.each([
    ['en-US', '1,234', 1234, '1,234'],
    ['en-US', '1,234.5', 1234.5, '1,234.5'],
    ['de-DE', '1.234', 1234, '1.234'],
    ['de-DE', '1.234,5', 1234.5, '1.234,5'],
    ['de-DE', '-1,5', -1.5, '-1,5'],
    ['fr-FR', '1 234,5', 1234.5, '1 234,5'],
    ['de-CH', "1'234.5", 1234.5, "1'234.5"],
    ['en-IN', '12,34,567', 1234567, '12,34,567'],
    ['ar-EG', '١٢', 12, '١٢'],
  ])('%s reads %s', async (locale, text, n, shown) => {
    const w = make({ locale })
    await type(w, text)
    expect(emitted(w).at(-1)).toEqual([n])
    expect(val(w).replace(/[\u00a0\u202f]/g, ' ').replace(/’/g, "'")).toBe(shown)
  })

  it.each([
    ['en-US', '1,5'],
    ['de-DE', '1.5'],
    ['en-US', '12abc'],
  ])('%s refuses %s', async (locale, text) => {
    const w = make({ locale })
    await type(w, text)
    expect(emitted(w)).toHaveLength(0)
    expect(val(w)).toBe('')
  })

  it('takes the locale of a ConfigProvider, and the prop wins', async () => {
    const Host = defineComponent({
      render: () => h(ConfigProvider, { locale: 'de-DE' }, { default: () => [h(NumberInput, { modelValue: 1.5, 'aria-label': 'A' }), h(NumberInput, { modelValue: 1.5, locale: 'en-US', 'aria-label': 'B' })] }),
    })
    const w = mount(Host)
    expect(w.findAll('input').map((i) => (i.element as HTMLInputElement).value)).toEqual(['1,5', '1.5'])
  })
})

describe('NumberInput formatOptions', () => {
  const eur = { locale: 'de-DE', formatOptions: { style: 'currency', currency: 'EUR' } }

  it('displays currency and keeps the number in the model', async () => {
    const w = make({ ...eur, modelValue: 1250 })
    expect(val(w).replace(/\u00a0/g, ' ')).toBe('1.250,00 €')
    expect(input(w).attributes('aria-valuetext')).toContain('€')
    await type(w, '2.000,5 €')
    expect(emitted(w).at(-1)).toEqual([2000.5])
  })

  it('does not change a value finer than the display on blur', async () => {
    const w = make({ ...eur, modelValue: 1.23456 })
    await input(w).trigger('blur')
    expect(emitted(w)).toHaveLength(0)
    await input(w).trigger('keydown', { key: 'ArrowUp' })
    expect(emitted(w).at(-1)).toEqual([2.23])
  })

  it('rounds typed text to the digits the format shows', async () => {
    const w = make(eur)
    await type(w, '1,239')
    expect(emitted(w).at(-1)).toEqual([1.24])
  })

  it('reads a percentage as a fraction', async () => {
    const w = make({ formatOptions: { style: 'percent' }, modelValue: 0.5, step: 0.01 })
    expect(val(w)).toBe('50%')
    await type(w, '75')
    expect(emitted(w).at(-1)).toEqual([0.75])
  })

  it('formats units and accounting negatives back to numbers', async () => {
    const unit = make({ formatOptions: { style: 'unit', unit: 'kilometer-per-hour' } })
    await type(unit, '90 km/h')
    expect(emitted(unit).at(-1)).toEqual([90])
    const acc = make({ formatOptions: { style: 'currency', currency: 'USD', currencySign: 'accounting' } })
    await type(acc, '($12.50)')
    expect(emitted(acc).at(-1)).toEqual([-12.5])
    expect(val(acc)).toBe('($12.50)')
  })

  it('can turn grouping off, and precision still pads', () => {
    const w = make({ modelValue: 1234.5, precision: 2, formatOptions: { useGrouping: false } })
    expect(val(w)).toBe('1234.50')
  })

  it('falls back to a plain number for options Intl rejects', () => {
    const w = make({ modelValue: 5, formatOptions: { style: 'currency' } })
    expect(val(w)).toBe('5')
  })
})

describe('NumberInput controlled and reset', () => {
  it('snaps back when the parent rejects the change', async () => {
    const w = make({ modelValue: 1 })
    await type(w, '5')
    expect(val(w)).toBe('1')
  })

  it('restores the initial value on form reset and emits it', async () => {
    const Host = defineComponent({
      data: () => ({ v: 3 as number | null }),
      render() {
        return h('form', [h(NumberInput, { modelValue: this.v, 'onUpdate:modelValue': (v: number | null) => (this.v = v), 'aria-label': 'A' })])
      },
    })
    const w = mount(Host, { attachTo: document.body })
    await type(w, '9')
    ;(w.element as HTMLFormElement).reset()
    await new Promise((r) => setTimeout(r))
    await flushPromises()
    expect(val(w)).toBe('3')
    expect(w.vm.v).toBe(3)
    w.unmount()
  })
})
