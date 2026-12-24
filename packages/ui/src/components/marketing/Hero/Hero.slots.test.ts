import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, nextTick, ref } from 'vue'
import Hero from './Hero.vue'
import ConversationList from '../../data-display/ConversationList/ConversationList.vue'

const late = (template: string, extra: Record<string, unknown> = {}) => {
  const show = ref(false)
  const w = mount(defineComponent({ components: { Hero, ConversationList }, setup: () => ({ show, ...extra }), template }))
  return { w, show }
}

describe('slots that appear after mount', () => {
  it.each([
    ['announcement', 'announcement', 'hero-announcement'],
    ['with-form', 'form', 'hero-form'],
    ['with-stats', 'stats', 'hero-stats'],
    ['with-logos', 'logos', 'hero-logos'],
    ['bento', 'bento', 'hero-bento'],
    ['split', 'media', 'hero-media'],
  ])('Hero %s renders its late %s slot', async (variant, slot, part) => {
    const { w, show } = late(`<Hero title="Sample" variant="${variant}"><template v-if="show" #${slot}><p>late</p></template></Hero>`)
    expect(w.find(`[data-slot="${part}"]`).exists()).toBe(false)
    show.value = true
    await nextTick()
    expect(w.find(`[data-slot="${part}"]`).exists()).toBe(true)
  })
  it('ConversationList renders late actions', async () => {
    const { w, show } = late(`<ConversationList :items="items"><template v-if="show" #actions><button>Pin</button></template></ConversationList>`, { items: [{ id: 'a', title: 'Sample chat' }] })
    show.value = true
    await nextTick()
    expect(w.text()).toContain('Pin')
  })
})
