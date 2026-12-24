import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref, type Component } from 'vue'
import { ConfigProvider } from '../../layout/ConfigProvider'
import { Sheet, SheetBody, SheetContent } from '../Sheet'
import { Dialog, DialogBody, DialogContent } from './index'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe.each([
  ['dialog', DialogBody, 'Dialog content', Dialog, DialogContent],
  ['sheet', SheetBody, 'Sheet content', Sheet, SheetContent],
] as const)('%s body', (slot, Body, name, Root, Content) => {
  const overflow = (on: boolean) => {
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(on ? 500 : 100)
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(100)
  }

  it('is a plain block while everything fits', async () => {
    overflow(false)
    wrapper = mount(Body, { slots: { default: 'Text' }, props: { class: 'extra' } as never })
    await nextTick()
    const el = wrapper.find(`[data-slot="${slot}-body"]`)
    expect(el.classes()).toEqual(expect.arrayContaining(['overflow-y-auto', 'min-h-0', 'extra']))
    expect(el.attributes('tabindex')).toBeUndefined()
    expect(el.attributes('role')).toBeUndefined()
  })

  it('becomes a named, focusable region when it scrolls, also after late content', async () => {
    overflow(false)
    const more = ref(false)
    wrapper = mount(defineComponent(() => () => h(Body, null, () => (more.value ? h('p', 'more') : 'x'))))
    overflow(true)
    more.value = true
    await new Promise((r) => setTimeout(r, 0))
    await nextTick()
    const el = wrapper.find(`[data-slot="${slot}-body"]`)
    expect(el.attributes()).toMatchObject({ tabindex: '0', role: 'region', 'aria-label': name })
  })

  it('takes its name from labels, then the provider', async () => {
    overflow(true)
    wrapper = mount(defineComponent(() => () => h(ConfigProvider, { labels: { [`${slot}Body.label`]: 'Inhalt' } }, () => [h(Body), h(Body, { labels: { label: 'Eigen' } } as never)])))
    await nextTick()
    expect(wrapper.findAll(`[data-slot="${slot}-body"]`).map((e) => e.attributes('aria-label'))).toEqual(['Inhalt', 'Eigen'])
  })

  it('makes the panel stop scrolling as a whole', async () => {
    wrapper = mount(Root as Component, { props: { open: true }, slots: { default: () => h(Content as Component, null, () => h(Body)) }, attachTo: document.body })
    await nextTick()
    const panel = document.body.querySelector(`[data-slot="${slot}-content"]`)!
    expect(panel.className).toContain(`has-[>[data-slot=${slot}-body]]:overflow-hidden`)
    expect(panel.className).toContain(`has-[>form>[data-slot=${slot}-body]]:overflow-hidden`)
  })
})
