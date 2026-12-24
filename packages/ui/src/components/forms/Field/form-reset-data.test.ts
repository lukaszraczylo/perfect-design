import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { SelectRoot } from 'reka-ui'
import Calendar from '../Calendar/Calendar.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import DatePicker from '../DatePicker/DatePicker.vue'
import Input from '../Input/Input.vue'
import MultiSelect from '../MultiSelect/MultiSelect.vue'
import NumberInput from '../NumberInput/NumberInput.vue'
import Select from '../Select/Select.vue'
import SelectContent from '../Select/SelectContent.vue'
import SelectItem from '../Select/SelectItem.vue'
import SelectTrigger from '../Select/SelectTrigger.vue'
import SelectValue from '../Select/SelectValue.vue'

const tick = async () => {
  await flushPromises()
  await new Promise((r) => setTimeout(r, 5))
  await flushPromises()
}

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

interface Data {
  text: string
  number: number | null
  choice: string | undefined
  many: string[]
  day: Date | null
  agree: boolean
}
const EMPTY: Data = { text: '', number: null, choice: undefined, many: [], day: null, agree: false }
const LOADED: Data = { text: 'server', number: 5, choice: 'a', many: ['a'], day: new Date(2026, 4, 5), agree: true }
const SERVER: Data = { text: 'fresh', number: 9, choice: 'b', many: ['b'], day: new Date(2026, 6, 7), agree: false }
const options = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B' },
  { value: 'c', label: 'C' },
]

function host(start: Data, onReset?: (model: ReturnType<typeof ref<Data>>) => void) {
  const model = ref<Data>({ ...start })
  const bind = <K extends keyof Data>(key: K) => ({
    modelValue: model.value![key],
    'onUpdate:modelValue': (v: unknown) => (model.value = { ...model.value!, [key]: v as Data[K] }),
  })
  wrapper = mount(
    defineComponent(() => () =>
      h('form', { onReset: () => onReset?.(model) }, [
        h(Input, { 'aria-label': 'Text', ...bind('text') }),
        h(NumberInput, { 'aria-label': 'Number', ...bind('number') }),
        h(Select, { name: 'choice', ...bind('choice') } as never, {
          default: () => [
            h(SelectTrigger, { 'aria-label': 'Choice' }, () => h(SelectValue)),
            h(SelectContent, () => options.map((o) => h(SelectItem, { value: o.value }, () => o.label))),
          ],
        }),
        h(MultiSelect, { 'aria-label': 'Many', options, ...bind('many') } as never),
        h(DatePicker, { 'aria-label': 'Day', open: true, ...bind('day') } as never),
        h(Checkbox, { 'aria-label': 'Agree', ...bind('agree') } as never),
        h('button', { type: 'reset' }, 'Reset'),
      ]),
    ),
    { attachTo: document.body },
  )
  const w = wrapper
  const form = w.element as HTMLFormElement
  const field = (label: string) => w.find<HTMLInputElement>(`input[aria-label=${label}], [data-slot=number-input-field][aria-label=${label}]`)
  async function edit() {
    await field('Text').setValue('typed')
    await field('Number').setValue('42')
    await field('Number').trigger('blur')
    w.findComponent(SelectRoot).vm.$emit('update:modelValue', 'c')
    w.findComponent(Calendar).vm.$emit('update:modelValue', new Date(2026, 0, 2))
    await tick()
  }
  const load = async (data: Data) => {
    model.value = { ...data }
    await tick()
  }
  const reset = async () => {
    form.reset()
    await tick()
  }
  const shown = () => ({ text: field('Text').element.value, number: field('Number').element.value, date: w.find('[data-slot=date-picker-value]').text() })
  return { model, edit, load, reset, shown }
}

/** The controls that put a value back; MultiSelect and Checkbox leave their model alone, as before. */
const restored = (d: Data) => ({ text: d.text, number: d.number, choice: d.choice, day: d.day })

describe('form reset with bound controls', () => {
  it('goes back to the values of setup', async () => {
    const { model, edit, reset } = host(LOADED)
    await tick()
    await edit()
    await reset()
    expect(restored(model.value!)).toEqual(restored(LOADED))
  })

  it('goes back to the data loaded after mount, not to the blank form before it', async () => {
    const { model, edit, load, reset, shown } = host(EMPTY)
    await tick()
    await load(LOADED)
    await edit()
    await reset()
    expect(restored(model.value!)).toEqual(restored(LOADED))
    expect(shown()).toMatchObject({ text: 'server', number: '5' })
    expect(model.value!.many).toEqual(['a'])
    expect(model.value!.agree).toBe(true)
  })

  it('lets a value the app sets right after form.reset() win', async () => {
    const { model, edit, shown } = host(LOADED)
    await tick()
    await edit()
    ;(wrapper!.element as HTMLFormElement).reset()
    model.value = { ...SERVER }
    await tick()
    expect(model.value).toEqual(SERVER)
    expect(shown()).toMatchObject({ text: 'fresh', number: '9' })
  })

  it('lets a value the app sets in its reset handler win', async () => {
    const { model, edit, shown } = host(LOADED, (m) => (m.value = { ...SERVER }))
    await tick()
    await edit()
    wrapper!.find('button[type=reset]').element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await tick()
    expect(model.value).toEqual(SERVER)
    expect(shown()).toMatchObject({ text: 'fresh', number: '9' })
  })

  it('keeps the setup value of a field the app never replaced', async () => {
    const { model, edit, load, reset } = host(LOADED)
    await tick()
    await edit()
    await load({ ...model.value!, text: 'saved' })
    await reset()
    expect(restored(model.value!)).toEqual({ ...restored(LOADED), text: 'saved' })
  })
})
