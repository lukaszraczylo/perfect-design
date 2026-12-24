import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, type Component } from 'vue'
import RadioGroup from './RadioGroup.vue'
import RadioGroupItem from './RadioGroupItem.vue'
import SegmentedControl from '../SegmentedControl/SegmentedControl.vue'
import PlanPicker from '../PlanPicker/PlanPicker.vue'
import TagsInput from '../TagsInput/TagsInput.vue'
import PinInput from '../PinInput/PinInput.vue'
import RadioCardGroup from '../RadioCard/RadioCardGroup.vue'
import RadioCard from '../RadioCard/RadioCard.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('dir')
})

const cases: [string, Component, Record<string, unknown>, string][] = [
  ['RadioGroup', RadioGroup, { 'aria-label': 'x' }, '[data-slot=radio-group]'],
  ['SegmentedControl', SegmentedControl, { 'aria-label': 'x', options: [{ value: 'a', label: 'A' }] }, '[data-slot=segmented-control]'],
  ['PlanPicker', PlanPicker, { 'aria-label': 'x', plans: [{ id: 'a', name: 'Sample plan', price: 1 }] }, '[data-slot=plan-picker-group]'],
  ['TagsInput', TagsInput, { ariaLabel: 'x' }, '[data-slot=tags-input]'],
  ['PinInput', PinInput, { 'aria-label': 'x' }, '[data-slot=pin-input]'],
]

async function render(component: Component, props: Record<string, unknown>) {
  wrapper = (mount as (c: Component, o: object) => VueWrapper)(component, {
    props,
    slots: component === RadioGroup ? { default: () => h(RadioGroupItem, { value: 'a', label: 'A' }) } : {},
    attachTo: document.body,
  })
  await flushPromises()
}
const dirOf = (selector: string) => document.querySelector(selector)!.getAttribute('dir')

describe.each(cases)('%s reading direction', (_name, component, props, selector) => {
  it('follows a right-to-left page', async () => {
    document.documentElement.dir = 'rtl'
    await render(component, props)
    expect(dirOf(selector)).toBe('rtl')
  })
  it('stays ltr on a left-to-right page', async () => {
    await render(component, props)
    expect(dirOf(selector)).toBe('ltr')
  })
  it('lets the dir prop win', async () => {
    document.documentElement.dir = 'rtl'
    await render(component, { ...props, dir: 'ltr' })
    expect(dirOf(selector)).toBe('ltr')
  })
})

describe('PinInput with digits', () => {
  it('keeps digits left to right on a right-to-left page', async () => {
    document.documentElement.dir = 'rtl'
    await render(PinInput, { 'aria-label': 'x', type: 'number' })
    expect(dirOf('[data-slot=pin-input]')).toBe('ltr')
  })
})

describe('RadioCardGroup arrow keys', () => {
  async function arrow(key: string, rtl: boolean) {
    if (rtl) document.documentElement.dir = 'rtl'
    const seen: unknown[] = []
    wrapper = mount(RadioCardGroup, {
      props: { defaultValue: 'b', 'onUpdate:modelValue': (v: string) => seen.push(v) },
      attrs: { 'aria-label': 'x' },
      slots: { default: () => ['a', 'b', 'c'].map((value) => h(RadioCard, { value, title: value })) },
      attachTo: document.body,
    })
    await flushPromises()
    const radio = document.querySelectorAll('input[type=radio]')[1]
    radio.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    return seen
  }
  it('goes to the next card with ArrowRight on a left-to-right page', async () => expect(await arrow('ArrowRight', false)).toEqual(['c']))
  it('goes to the previous card with ArrowRight on a right-to-left page', async () => expect(await arrow('ArrowRight', true)).toEqual(['a']))
  it('goes to the next card with ArrowLeft on a right-to-left page', async () => expect(await arrow('ArrowLeft', true)).toEqual(['c']))
  it('keeps ArrowDown as next', async () => expect(await arrow('ArrowDown', true)).toEqual(['c']))
})
