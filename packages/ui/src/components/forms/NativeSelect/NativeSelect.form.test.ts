import { flushPromises, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { NativeSelect } from '.'

afterEach(() => (document.body.innerHTML = ''))
const options = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B' },
]
const form = (inner: string, data: Record<string, unknown> = {}) =>
  mount({ components: { NativeSelect }, data: () => ({ options, ...data }), template: `<form>${inner}</form>` }, { attachTo: document.body })
const submitted = (el: Element) => new FormData(el as HTMLFormElement).get('n')

describe('NativeSelect in a form', () => {
  it('shows and submits the first option when uncontrolled without a placeholder', async () => {
    const w = form('<NativeSelect name="n" aria-label="N" :options="options" />')
    await nextTick()
    expect(w.find('select').element.selectedIndex).toBe(0)
    expect(submitted(w.element)).toBe('a')
  })

  it('keeps a selected option from the slot when uncontrolled', async () => {
    const w = form('<NativeSelect name="n" aria-label="N" placeholder="Pick"><option value="a">A</option><option value="b" selected>B</option></NativeSelect>')
    await nextTick()
    expect(submitted(w.element)).toBe('b')
    expect(w.find('select').attributes('data-placeholder')).toBeUndefined()
  })

  it('still shows the placeholder when uncontrolled', async () => {
    const w = form('<NativeSelect name="n" aria-label="N" placeholder="Pick" :options="options" />')
    await nextTick()
    expect(w.find('select').element.value).toBe('')
  })

  it.each([
    'v-model="v"',
    ':model-value="v"',
    '@update:model-value="v = $event"',
  ])('shows nothing selected while a bound model is undefined (%s)', async (binding) => {
    const w = form(`<NativeSelect name="n" aria-label="N" :options="options" ${binding} />`, { v: undefined })
    await nextTick()
    expect(w.find('select').element.selectedIndex).toBe(-1)
    expect(submitted(w.element)).toBeNull()
  })

  it('selects nothing again when the parent clears the model', async () => {
    const w = form('<NativeSelect name="n" aria-label="N" :options="options" v-model="v" />', { v: undefined })
    await w.find('select').setValue('b')
    expect(w.vm.v).toBe('b')
    ;(w.vm as unknown as { v?: string }).v = undefined
    await nextTick()
    expect(w.find('select').element.selectedIndex).toBe(-1)
  })

  it('restores the model on form reset', async () => {
    const w = form('<NativeSelect name="n" aria-label="N" :options="options" v-model="v" />', { v: 'b' })
    await w.find('select').setValue('a')
    ;(w.element as HTMLFormElement).reset()
    await new Promise((r) => setTimeout(r, 10))
    await flushPromises()
    expect(w.vm.v).toBe('b')
    expect(submitted(w.element)).toBe('b')
  })
})
