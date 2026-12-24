import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import Input from './Input.vue'
import FormSection from '../FormSection/FormSection.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

describe('slots that appear after mount', () => {
  it.each(['prefix', 'suffix'])('Input renders a late %s slot and keeps focus', async (slot) => {
    const on = ref(false)
    wrapper = mount(
      defineComponent(() => () => h(Input, { 'aria-label': 'x', modelValue: 'abc' }, on.value ? { [slot]: () => 'mark' } : {})),
      { attachTo: document.body },
    )
    wrapper.find('input').element.focus()
    wrapper.find('input').element.setSelectionRange(1, 2)
    on.value = true
    await flushPromises()
    const input = wrapper.find('input').element
    expect(wrapper.find(`[data-slot=input-${slot}]`).text()).toBe('mark')
    expect(input.className).toContain(slot === 'prefix' ? 'ps-9' : 'pe-9')
    expect(document.activeElement).toBe(input)
    expect([input.selectionStart, input.selectionEnd]).toEqual([1, 2])
    on.value = false
    await flushPromises()
    expect(wrapper.find(`[data-slot=input-${slot}]`).exists()).toBe(false)
  })

  it.each(['title', 'description', 'aside'])('FormSection renders a late %s slot', async (slot) => {
    const on = ref(false)
    wrapper = mount(
      defineComponent(() => () => h(FormSection, { 'aria-label': 'x' }, on.value ? { [slot]: () => 'late text' } : {})),
    )
    on.value = true
    await flushPromises()
    expect(wrapper.find(`[data-slot=form-section-${slot}]`).text()).toBe('late text')
  })
})
