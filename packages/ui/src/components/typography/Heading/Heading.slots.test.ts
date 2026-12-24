import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import Heading from './Heading.vue'

describe('Heading slots added after mount', () => {
  it.each(['eyebrow', 'description'])('renders a late %s slot and removes it again', async (slot) => {
    const show = ref(false)
    const w = mount(defineComponent({ render: () => h(Heading, null, { default: () => 'Title', ...(show.value && { [slot]: () => 'Late text' }) }) }))
    expect(w.text()).toBe('Title')
    show.value = true
    await nextTick()
    expect(w.text()).toContain('Late text')
    expect(w.find('[data-slot=heading-group]').exists()).toBe(true)
    show.value = false
    await nextTick()
    expect(w.text()).toBe('Title')
    expect(w.find('[data-slot=heading-group]').exists()).toBe(false)
  })
})
