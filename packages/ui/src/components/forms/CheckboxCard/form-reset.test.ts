import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref, type Component } from 'vue'
import CheckboxVue from '../Checkbox/Checkbox.vue'
import CheckboxCardVue from './CheckboxCard.vue'
import CheckboxCardGroupVue from './CheckboxCardGroup.vue'
import ColorPickerVue from '../ColorPicker/ColorPicker.vue'
import PlanPickerVue from '../PlanPicker/PlanPicker.vue'
import RadioCardVue from '../RadioCard/RadioCard.vue'
import RadioCardGroupVue from '../RadioCard/RadioCardGroup.vue'
import RadioGroupVue from '../RadioGroup/RadioGroup.vue'
import RadioGroupItemVue from '../RadioGroup/RadioGroupItem.vue'
import RatingVue from '../Rating/Rating.vue'
import SegmentedControlVue from '../SegmentedControl/SegmentedControl.vue'
import SliderVue from '../Slider/Slider.vue'
import SwitchVue from '../Switch/Switch.vue'

const tick = async () => {
  for (let i = 0; i < 3; i++) {
    await flushPromises()
    await new Promise((r) => setTimeout(r, 5))
  }
}

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

const options = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B' },
]
const plans = [
  { id: 'a', name: 'Sample plan A', price: 1 },
  { id: 'b', name: 'Sample plan B', price: 2 },
]

const click = (selector: string, index = 0) => (form: HTMLFormElement) => form.querySelectorAll<HTMLElement>(selector)[index].click()
const press = (selector: string, ...keys: string[]) => (form: HTMLFormElement) =>
  keys.forEach((key) => form.querySelector<HTMLElement>(selector)!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })))
const type = (selector: string, value: string) => (form: HTMLFormElement) => {
  const el = form.querySelector<HTMLInputElement>(selector)!
  el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

interface Case {
  name: string
  component: Component
  start: unknown
  next: unknown
  /** The user's own edit that turns `start` into `next`; absent for an untouched control. */
  act?: (form: HTMLFormElement) => unknown
  props?: Record<string, unknown>
  children?: () => unknown
  posted?: (form: HTMLFormElement) => unknown
  wanted?: unknown
}

const data = (form: HTMLFormElement) => new FormData(form).getAll('f')
const checkedValues = (form: HTMLFormElement) => [...form.querySelectorAll<HTMLInputElement>('input:checked')].map((i) => i.value)

const radioItems = () => [h(RadioGroupItemVue, { value: 'a', label: 'A' }), h(RadioGroupItemVue, { value: 'b', label: 'B' })]
const radioCards = () => [h(RadioCardVue, { value: 'a', title: 'A' }), h(RadioCardVue, { value: 'b', title: 'B' })]
const checkCards = () => [h(CheckboxCardVue, { value: 'a', title: 'A' }), h(CheckboxCardVue, { value: 'b', title: 'B' })]

const cases: Case[] = [
  { name: 'RadioGroup', act: click('[data-slot=radio-group-item]', 1), component: RadioGroupVue, start: 'a', next: 'b', props: { name: 'f', 'aria-label': 'x' }, children: radioItems, posted: data, wanted: ['a'] },
  { name: 'RadioCardGroup', act: click('input[type=radio]', 1), component: RadioCardGroupVue, start: 'a', next: 'b', props: { name: 'f', 'aria-label': 'x' }, children: radioCards, posted: data, wanted: ['a'] },
  { name: 'RadioCardGroup unchanged', component: RadioCardGroupVue, start: 'a', next: 'a', props: { name: 'f', 'aria-label': 'x' }, children: radioCards, posted: data, wanted: ['a'] },
  { name: 'SegmentedControl', act: click('[data-slot=segmented-control-item]', 1), component: SegmentedControlVue, start: 'a', next: 'b', props: { name: 'f', options, 'aria-label': 'x' }, posted: data, wanted: ['a'] },
  { name: 'Switch', act: click('[data-slot=switch]'), component: SwitchVue, start: true, next: false, props: { name: 'f', label: 'x' }, posted: data, wanted: ['on'] },
  { name: 'Switch unchanged', component: SwitchVue, start: true, next: true, props: { name: 'f', label: 'x' }, posted: data, wanted: ['on'] },
  { name: 'Checkbox', act: click('[data-slot=checkbox]'), component: CheckboxVue, start: true, next: false, props: { name: 'f', label: 'x' }, posted: data, wanted: ['on'] },
  { name: 'Checkbox unchanged', component: CheckboxVue, start: true, next: true, props: { name: 'f', label: 'x' }, posted: data, wanted: ['on'] },
  { name: 'CheckboxCard', act: click('input'), component: CheckboxCardVue, start: true, next: false, props: { name: 'f', value: 'v', title: 'x' }, posted: data, wanted: ['v'] },
  { name: 'CheckboxCard unchanged', component: CheckboxCardVue, start: true, next: true, props: { name: 'f', value: 'v', title: 'x' }, posted: data, wanted: ['v'] },
  { name: 'CheckboxCardGroup', act: click('input', 1), component: CheckboxCardGroupVue, start: ['a'], next: ['a', 'b'], props: { name: 'f', 'aria-label': 'x' }, children: checkCards, posted: checkedValues, wanted: ['a'] },
  { name: 'Rating', act: press('[data-slot=rating]', 'ArrowRight', 'ArrowRight'), component: RatingVue, start: 2, next: 4, props: { name: 'f', 'aria-label': 'x' }, posted: data, wanted: ['2'] },
  { name: 'Slider', act: press('[data-slot=slider-thumb]', 'End'), component: SliderVue, start: [20], next: [100], props: { name: 'f', 'aria-label': 'x' } },
  { name: 'ColorPicker', act: type('[data-slot=color-picker-input]', '#445566'), component: ColorPickerVue, start: '#112233', next: '#445566', props: { name: 'f', inputLabel: 'x' }, posted: data, wanted: ['#112233'] },
  { name: 'PlanPicker', act: click('[data-slot=plan-picker-item]', 1), component: PlanPickerVue, start: 'a', next: 'b', props: { name: 'f', plans, 'aria-label': 'x' }, posted: data, wanted: ['a'] },
  { name: 'PlanPicker required', act: click('[data-slot=plan-picker-item]', 1), component: PlanPickerVue, start: 'a', next: 'b', props: { name: 'f', plans, required: true, 'aria-label': 'x' }, posted: data, wanted: ['a'] },
]

describe('form.reset() restores choice controls', () => {
  const render = (c: Case, bind: () => Record<string, unknown>) => {
    const Root = c.component
    wrapper = mount(
      defineComponent(() => () => h('form', [h(Root as never, { ...c.props, ...bind() }, c.children ? { default: c.children } : undefined)])),
      { attachTo: document.body },
    )
    return wrapper.element as HTMLFormElement
  }

  it.each(cases)('$name, bound with v-model', async (c) => {
    const model = ref(c.start)
    const form = render(c, () => ({ modelValue: model.value, 'onUpdate:modelValue': (v: unknown) => (model.value = v) }))
    await tick()
    c.act?.(form)
    await tick()
    expect(model.value).toEqual(c.next)
    form.reset()
    await tick()
    expect(model.value).toEqual(c.start)
    if (c.posted) expect(c.posted(form)).toEqual(c.wanted)
  })

  // Rating and ColorPicker have no `defaultValue`.
  it.each(cases.filter((c) => c.component !== RatingVue && c.component !== ColorPickerVue))('$name, uncontrolled', async (c) => {
    const seen: unknown[] = []
    const form = render(c, () => ({ defaultValue: c.start, 'onUpdate:modelValue': (v: unknown) => seen.push(v) }))
    await tick()
    c.act?.(form)
    await tick()
    form.reset()
    await tick()
    if (c.act) expect(seen.at(-1)).toEqual(c.start)
    else expect(seen).toEqual([])
    if (c.posted) expect(c.posted(form)).toEqual(c.wanted)
  })
})
