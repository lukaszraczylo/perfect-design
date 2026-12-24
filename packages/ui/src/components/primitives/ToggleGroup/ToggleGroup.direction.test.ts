import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import ToggleGroup from './ToggleGroup.vue'
import ToggleGroupItem from './ToggleGroupItem.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.documentElement.removeAttribute('dir')
  document.body.innerHTML = ''
})

async function render(props: Record<string, unknown> = {}) {
  wrapper = mount(defineComponent({ render: () => h(ToggleGroup, { 'aria-label': 'Sample', ...props }, () => h(ToggleGroupItem, { value: 'a' }, () => 'A')) }), { attachTo: document.body })
  await nextTick()
  await nextTick()
  return document.querySelector('[data-slot=toggle-group]')!
}

describe('ToggleGroup direction', () => {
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
