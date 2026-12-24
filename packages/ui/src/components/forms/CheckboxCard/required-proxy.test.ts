import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import Field from '../Field/Field.vue'
import { Checkbox } from '../Checkbox'
import { RadioCard, RadioCardGroup } from '../RadioCard'
import { RadioGroup, RadioGroupItem } from '../RadioGroup'
import { SegmentedControl } from '../SegmentedControl'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../Select'
import { Switch } from '../Switch'

const components = { Field, Checkbox, RadioCard, RadioCardGroup, RadioGroup, RadioGroupItem, SegmentedControl, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Switch }
afterEach(() => (document.body.innerHTML = ''))

const controls: [string, string, unknown, unknown][] = [
  ['RadioGroup', '<RadioGroup v-model="v"><RadioGroupItem value="a" label="A" /></RadioGroup>', undefined, 'a'],
  ['RadioCardGroup', '<RadioCardGroup v-model="v"><RadioCard value="a" title="A" /></RadioCardGroup>', undefined, 'a'],
  ['SegmentedControl', `<SegmentedControl v-model="v" :options="[{ value: 'a', label: 'A' }]" />`, undefined, 'a'],
  ['Checkbox', '<Checkbox v-model="v" />', false, true],
  ['Switch', '<Switch v-model="v" />', false, true],
  ['Select', '<Select v-model="v"><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="a">A</SelectItem></SelectContent></Select>', undefined, 'a'],
]

describe.each(controls)('required %s without a name', (_, template, empty, filled) => {
  it('blocks submission and shows the message until it has a value', async () => {
    const w = mount({ components, data: (): { v: any } => ({ v: empty }), template: `<form><Field label="Choice" required>${template}</Field></form>` }, { attachTo: document.body })
    const el = w.element as HTMLFormElement
    await nextTick()
    await nextTick()
    expect(el.checkValidity()).toBe(false)
    await nextTick()
    expect(w.find('[data-slot=field-error]').exists()).toBe(true)
    ;(w.vm as unknown as { v: unknown }).v = filled
    await nextTick()
    await nextTick()
    expect(el.checkValidity()).toBe(true)
    expect(w.find('[data-slot=field-error]').exists()).toBe(false)
    w.unmount()
  })
})

describe('null models', () => {
  it.each([
    ['RadioGroup', '<RadioGroup v-model="v" aria-label="Choice"><RadioGroupItem value="a" label="A" /></RadioGroup>'],
    ['SegmentedControl', `<SegmentedControl v-model="v" aria-label="Choice" :options="[{ value: 'a', label: 'A' }]" />`],
  ])('%s takes null as nothing selected', async (_, template) => {
    const w = mount({ components, data: (): { v: string | null } => ({ v: null }), template })
    expect(w.find('[aria-checked=true]').exists()).toBe(false)
    ;(w.vm as unknown as { v: unknown }).v = 'a'
    await nextTick()
    expect(w.find('[aria-checked=true]').exists()).toBe(true)
    ;(w.vm as unknown as { v: unknown }).v = null
    await nextTick()
    expect(w.find('[aria-checked=true]').exists()).toBe(false)
  })
})
