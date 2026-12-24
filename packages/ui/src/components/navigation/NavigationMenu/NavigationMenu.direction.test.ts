import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import NavigationMenu from './NavigationMenu.vue'
import NavigationMenuItem from './NavigationMenuItem.vue'
import NavigationMenuLink from './NavigationMenuLink.vue'
import NavigationMenuList from './NavigationMenuList.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.documentElement.removeAttribute('dir')
  document.body.innerHTML = ''
})

async function render(props: Record<string, unknown> = {}) {
  wrapper = mount(defineComponent({ render: () => h(NavigationMenu, props, () => h(NavigationMenuList, null, () => h(NavigationMenuItem, null, () => h(NavigationMenuLink, { href: '/a' }, () => 'A')))) }), { attachTo: document.body })
  await nextTick()
  await nextTick()
  return document.querySelector('[data-slot=navigation-menu]')!
}

describe('NavigationMenu direction', () => {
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
})
