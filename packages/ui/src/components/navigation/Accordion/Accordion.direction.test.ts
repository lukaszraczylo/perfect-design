import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import Accordion from './Accordion.vue'
import AccordionContent from './AccordionContent.vue'
import AccordionItem from './AccordionItem.vue'
import AccordionTrigger from './AccordionTrigger.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.documentElement.removeAttribute('dir')
  document.body.innerHTML = ''
})

/** Focus after `key` on the second of three headers in a horizontal accordion. */
async function press(key: string, props: Record<string, unknown> = {}) {
  wrapper = mount(
    defineComponent({
      render: () => h(Accordion, { orientation: 'horizontal', ...props }, () => ['a', 'b', 'c'].map((v) => h(AccordionItem, { value: v }, () => [h(AccordionTrigger, null, () => v), h(AccordionContent, null, () => 'Body')]))),
    }),
    { attachTo: document.body },
  )
  await nextTick()
  await nextTick()
  const second = wrapper.findAll('[data-slot=accordion-trigger]')[1]!
  ;(second.element as HTMLElement).focus()
  await second.trigger('keydown', { key })
  return document.activeElement!.textContent!.trim()
}

describe('Accordion direction', () => {
  it('Left goes to the next header when the page is right to left', async () => {
    document.documentElement.dir = 'rtl'
    expect(await press('ArrowLeft')).toBe('c')
  })

  it('an explicit dir wins over the page', async () => {
    document.documentElement.dir = 'rtl'
    expect(await press('ArrowLeft', { dir: 'ltr' })).toBe('a')
  })

  it('keeps the default on a left-to-right page', async () => {
    expect(await press('ArrowLeft')).toBe('a')
  })
})
