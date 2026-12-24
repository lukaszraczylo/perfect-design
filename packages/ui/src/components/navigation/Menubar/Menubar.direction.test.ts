import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import Menubar from './Menubar.vue'
import MenubarContent from './MenubarContent.vue'
import MenubarItem from './MenubarItem.vue'
import MenubarMenu from './MenubarMenu.vue'
import MenubarSub from './MenubarSub.vue'
import MenubarSubContent from './MenubarSubContent.vue'
import MenubarSubTrigger from './MenubarSubTrigger.vue'
import MenubarTrigger from './MenubarTrigger.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.documentElement.removeAttribute('dir')
  document.body.innerHTML = ''
})

async function render(props: Record<string, unknown> = {}) {
  wrapper = mount(defineComponent({ render: () => h(Menubar, { 'aria-label': 'Sample', ...props }, () =>
    h(MenubarMenu, { value: 'a' }, () => [
      h(MenubarTrigger, null, () => 'File'),
      h(MenubarContent, null, () => h(MenubarSub, { open: true }, () => [h(MenubarSubTrigger, null, () => 'More'), h(MenubarSubContent, null, () => h(MenubarItem, null, () => 'Item'))])),
    ]),
  ) }), { attachTo: document.body })
  await nextTick()
  await nextTick()
  return document.querySelector('[data-slot=menubar]')!
}

describe('Menubar direction', () => {
  it('follows a right-to-left page when no dir is passed', async () => {
    document.documentElement.dir = 'rtl'
    expect((await render()).getAttribute('dir')).toBe('rtl')
  })

  it('an explicit dir wins over the page', async () => {
    document.documentElement.dir = 'rtl'
    expect((await render({ dir: 'ltr' })).getAttribute('dir')).toBe('ltr')
  })

  it('keeps the default on a left-to-right page', async () => {
    expect((await render()).getAttribute('dir')).toBe('ltr')
  })

  it('passes it on to portalled content', async () => {
    document.documentElement.dir = 'rtl'
    await render({ modelValue: 'a' })
    await new Promise((r) => setTimeout(r, 20))
    expect(document.querySelector('[data-slot=menubar-content]')!.getAttribute('dir')).toBe('rtl')
    expect(document.querySelector('[data-slot=menubar-sub-content]')!.getAttribute('dir')).toBe('rtl')
  })
})
