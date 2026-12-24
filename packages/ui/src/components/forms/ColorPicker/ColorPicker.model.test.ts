import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { describe, expect, it } from 'vitest'
import { ColorPicker } from '.'

const input = (w: ReturnType<typeof mount>) => w.find<HTMLInputElement>('[data-slot=color-picker-input]')

describe('ColorPicker model', () => {
  it('lets a full hex value be typed with v-model', async () => {
    const w = mount(ColorPicker, {
      props: { modelValue: null, 'onUpdate:modelValue': (v: string | null) => w.setProps({ modelValue: v }) },
      attrs: { 'aria-label': 'Colour' },
    })
    let typed = ''
    for (const char of '#123456') {
      typed = input(w).element.value + char
      await input(w).setValue(typed)
      await nextTick()
    }
    expect(input(w).element.value).toBe('#123456')
    expect(w.emitted('update:modelValue')!.at(-1)).toEqual(['#123456'])
  })

  it('returns to the model when a controlled parent rejects a change', async () => {
    const w = mount(ColorPicker, { props: { modelValue: '#000000' }, attrs: { 'aria-label': 'Colour' } })
    await input(w).setValue('#ffffff')
    await nextTick()
    await nextTick()
    expect(input(w).element.value).toBe('#000000')
  })
})
