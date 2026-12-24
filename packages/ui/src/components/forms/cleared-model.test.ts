import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref, type Component } from 'vue'
import { CheckboxRoot, ComboboxRoot, RadioGroupRoot, SelectRoot, SliderRoot, SwitchRoot, TagsInputRoot } from 'reka-ui'
import CheckboxVue from './Checkbox/Checkbox.vue'
import CheckboxCardVue from './CheckboxCard/CheckboxCard.vue'
import CheckboxCardGroupVue from './CheckboxCard/CheckboxCardGroup.vue'
import ComboboxVue from './Combobox/Combobox.vue'
import MultiSelectVue from './MultiSelect/MultiSelect.vue'
import RadioCardVue from './RadioCard/RadioCard.vue'
import RadioCardGroupVue from './RadioCard/RadioCardGroup.vue'
import RadioGroupVue from './RadioGroup/RadioGroup.vue'
import RadioGroupItemVue from './RadioGroup/RadioGroupItem.vue'
import SegmentedControlVue from './SegmentedControl/SegmentedControl.vue'
import SelectVue from './Select/Select.vue'
import SelectContent from './Select/SelectContent.vue'
import SelectItem from './Select/SelectItem.vue'
import SelectTrigger from './Select/SelectTrigger.vue'
import SelectValue from './Select/SelectValue.vue'
import SliderVue from './Slider/Slider.vue'
import SwitchVue from './Switch/Switch.vue'
import TagsInputVue from './TagsInput/TagsInput.vue'
import PlanPickerVue from './PlanPicker/PlanPicker.vue'
import RatingVue from './Rating/Rating.vue'
import ToggleVue from '../primitives/Toggle/Toggle.vue'
import ToggleGroupVue from '../primitives/ToggleGroup/ToggleGroup.vue'
import ToggleGroupItemVue from '../primitives/ToggleGroup/ToggleGroupItem.vue'

const tick = async () => {
  await flushPromises()
  await new Promise((r) => setTimeout(r))
  await flushPromises()
}

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

interface Case {
  control: Component
  props?: Record<string, unknown>
  slots?: () => unknown
  root: Component
  pick: unknown
  other: unknown
  /** What the control shows as its current choice. */
  shown: () => unknown
  empty: unknown
  submitted: unknown
  /** A real user gesture, for controls where emitting on a root would skip their own state. */
  click?: () => Promise<void> | void
}

const all = (selector: string) => Array.from(document.querySelectorAll<HTMLElement>(selector))
const radios = () => all('[role=radio][aria-checked=true]').map((e) => e.getAttribute('value'))
const items = [h(RadioGroupItemVue, { value: 'a', label: 'A' }), h(RadioGroupItemVue, { value: 'b', label: 'B' })]
const cards = () => ['a', 'b'].map((v) => h(CheckboxCardVue, { value: v, title: v }))
const input = (i: number) => all('input[type=radio], input[type=checkbox]')[i]!

const CASES: Record<string, Case> = {
  RadioGroup: { control: RadioGroupVue, slots: () => items, root: RadioGroupRoot, pick: 'b', other: 'a', shown: radios, empty: [], submitted: 'b' },
  SegmentedControl: { control: SegmentedControlVue, props: { options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] }, root: RadioGroupRoot, pick: 'b', other: 'a', shown: radios, empty: [], submitted: 'b' },
  RadioCardGroup: { control: RadioCardGroupVue, slots: () => ['a', 'b'].map((v) => h(RadioCardVue, { value: v, title: v })), root: RadioGroupRoot, pick: 'b', other: 'a', shown: () => all('input[type=radio]:checked').length, empty: 0, submitted: 'b', click: () => input(1).click() },
  Select: {
    control: SelectVue,
    slots: () => [h(SelectTrigger, { 'aria-label': 'S' }, () => h(SelectValue, { placeholder: 'none' })), h(SelectContent, () => ['a', 'b'].map((v) => h(SelectItem, { value: v }, () => `item-${v}`)))],
    root: SelectRoot,
    pick: 'b',
    other: 'a',
    shown: () => document.querySelector('[role=combobox]')!.textContent,
    empty: 'none',
    submitted: 'b',
  },
  Checkbox: { control: CheckboxVue, root: CheckboxRoot, pick: true, other: false, shown: () => document.querySelector('[role=checkbox]')!.getAttribute('aria-checked'), empty: 'false', submitted: 'on' },
  Switch: { control: SwitchVue, root: SwitchRoot, pick: true, other: false, shown: () => document.querySelector('[role=switch]')!.getAttribute('aria-checked'), empty: 'false', submitted: 'on' },
  CheckboxCardGroup: { control: CheckboxCardGroupVue, slots: cards, root: CheckboxCardGroupVue, pick: ['b'], other: ['a'], shown: () => all('input[type=checkbox]:checked').length, empty: 0, submitted: 'b', click: () => input(1).click() },
  Slider: { control: SliderVue, root: SliderRoot, pick: [40], other: [10], shown: () => document.querySelector('[role=slider]')!.getAttribute('aria-valuenow'), empty: '0', submitted: '40' },
  TagsInput: { control: TagsInputVue, root: TagsInputRoot, pick: ['b'], other: ['a'], shown: () => all('[data-slot=tags-input-item]').length, empty: 0, submitted: 'b' },
  MultiSelect: { control: MultiSelectVue, props: { options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] }, root: ComboboxRoot, pick: ['b'], other: ['a'], shown: () => all('[data-slot=multi-select-chip]').length, empty: 0, submitted: 'b', click: async () => {
    document.querySelector<HTMLElement>('[data-slot=multi-select-trigger]')!.click()
    await tick()
    all('[role=option]')[1]!.click()
  } },
  Combobox: { control: ComboboxVue, props: { options: [{ value: 'a', label: 'Apple' }, { value: 'b', label: 'Banana' }] }, root: ComboboxRoot, pick: 'b', other: 'a', shown: () => document.querySelector<HTMLInputElement>('[role=combobox]')!.value, empty: '', submitted: 'b' },
}
CASES.CheckboxCard = { control: CheckboxCardVue, props: { value: 'on', title: 'T' }, root: CheckboxCardVue, pick: true, other: false, shown: () => all('input[type=checkbox]:checked').length, empty: 0, submitted: 'on', click: () => input(0).click() }
CASES.PlanPicker = { control: PlanPickerVue, props: { plans: ['a', 'b'].map((id) => ({ id, name: id, price: 1, currency: 'USD' })) }, root: PlanPickerVue, pick: 'b', other: 'a', shown: radios, empty: [], submitted: 'b', click: () => all('[role=radio]')[1]!.click() }
CASES.Rating = { control: RatingVue, root: RatingVue, pick: 1, other: 3, shown: () => document.querySelector('[role=slider]')!.getAttribute('aria-valuenow'), empty: '0', submitted: '1', click: () => void document.querySelector('[role=slider]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })) }
CASES.Toggle = { control: ToggleVue, root: ToggleVue, pick: true, other: false, shown: () => document.querySelector('[data-slot=toggle]')!.getAttribute('data-state'), empty: 'off', submitted: 'on', click: () => document.querySelector<HTMLElement>('[data-slot=toggle]')!.click() }
CASES.ToggleGroup = { control: ToggleGroupVue, props: { type: 'single' }, slots: () => ['a', 'b'].map((v) => h(ToggleGroupItemVue, { value: v }, () => v)), root: ToggleGroupVue, pick: 'b', other: 'a', shown: () => all('[data-state=on]').length, empty: 0, submitted: 'b', click: () => all('[data-slot=toggle-group-item]')[1]!.click() }

function host(c: Case, extra: Record<string, unknown>, controlled = true) {
  const model = ref<unknown>(undefined)
  wrapper = mount(
    defineComponent(() => () =>
      h('form', [
        h(
          c.control,
          { name: 'v', 'aria-label': 'Control', ...c.props, ...extra, ...(controlled ? { modelValue: model.value, 'onUpdate:modelValue': (v: unknown) => (model.value = v) } : {}) },
          c.slots ? { default: c.slots } : undefined,
        ),
      ]),
    ),
    { attachTo: document.body },
  )
  const form = wrapper.element as HTMLFormElement
  const submitted = () => [...new FormData(form).entries()].filter(([k]) => k === 'v' || k.startsWith('v[')).map(([, v]) => v).filter((v) => v !== '')
  const pick = async (v: unknown) => {
    if (c.click) await c.click()
    else wrapper!.findComponent(c.root).vm.$emit('update:modelValue', v)
    await tick()
  }
  return { model, form, submitted, pick }
}

describe.each(Object.entries(CASES))('%s', (name, c) => {
  // The others have no `required` of their own, or (Rating) take 1 as the lowest star.
  const required = !['Slider', 'Combobox', 'CheckboxCardGroup', 'Toggle', 'ToggleGroup'].includes(name)
  // Not form controls: nothing is submitted.
  const submits = !['Toggle', 'ToggleGroup'].includes(name)

  it('is empty again when the parent clears the model to undefined', async () => {
    const { model, form, submitted, pick } = host(c, required ? { required: true } : {})
    await tick()
    await pick(c.pick)
    expect(model.value).toEqual(c.pick)
    if (required) expect(form.checkValidity()).toBe(true)
    model.value = undefined
    await tick()
    expect(c.shown()).toEqual(c.empty)
    if (name !== 'Slider' && name !== 'Rating') expect(submitted()).toEqual([])
    if (required) expect(form.checkValidity()).toBe(false)
  })

  it('keeps a pick when uncontrolled', async () => {
    const { pick, submitted } = host(c, { defaultValue: c.other }, false)
    await tick()
    await pick(c.pick)
    if (name !== 'Combobox' && submits) expect(submitted()).toContain(c.submitted)
    expect(c.shown()).not.toEqual(c.empty)
  })

  it('does not move from a fixed value without a handler', async () => {
    const { pick } = host(c, { modelValue: c.other }, false)
    await tick()
    const before = c.shown()
    await pick(c.pick)
    expect(c.shown()).toEqual(before)
  })
})
