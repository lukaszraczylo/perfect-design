import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'
import ConfigProvider from '../components/layout/ConfigProvider/ConfigProvider.vue'
import { useInheritedDirection } from './use-direction'

const Probe = defineComponent({
  props: { dir: String },
  setup(props) {
    const dir = useInheritedDirection(() => props.dir)
    return () => h('i', { 'data-dir': dir.value ?? 'none' })
  },
})
const Rootless = defineComponent({
  setup(_, { slots }) {
    const dir = useInheritedDirection()
    return () => [slots.default?.(), h('b', { 'data-dir': dir.value ?? 'none' })]
  },
})
const observed = async () => {
  await new Promise((r) => setTimeout(r))
  await nextTick()
}

afterEach(() => {
  document.documentElement.removeAttribute('dir')
  document.body.innerHTML = ''
})

describe('useInheritedDirection', () => {
  it('is unset on a left-to-right page', async () => {
    const w = mount(Probe, { attachTo: document.body })
    await nextTick()
    expect(w.attributes('data-dir')).toBe('none')
    w.unmount()
  })

  it('reads the direction of the page', async () => {
    document.documentElement.dir = 'rtl'
    const w = mount(Probe, { attachTo: document.body })
    await nextTick()
    expect(w.attributes('data-dir')).toBe('rtl')
    w.unmount()
  })

  it('works for a component with several root nodes', async () => {
    document.documentElement.dir = 'rtl'
    const w = mount(Rootless, { attachTo: document.body })
    await nextTick()
    expect(w.get('b').attributes('data-dir')).toBe('rtl')
    w.unmount()
  })

  it('follows a later change of the page direction, and stops after unmount', async () => {
    const w = mount(Probe, { attachTo: document.body })
    const second = mount(Probe, { attachTo: document.body })
    document.documentElement.dir = 'rtl'
    await observed()
    expect(w.attributes('data-dir')).toBe('rtl')
    w.unmount()
    document.documentElement.dir = 'ltr'
    await observed()
    expect(second.attributes('data-dir')).toBe('none')
    second.unmount()
  })

  it('reads a change on a wrapper again when focus enters', async () => {
    const wrapper = document.body.appendChild(document.createElement('div'))
    const host = wrapper.appendChild(document.createElement('div'))
    const w = mount(() => h(Probe, null), { attachTo: host })
    await nextTick()
    wrapper.setAttribute('dir', 'rtl')
    wrapper.style.direction = 'rtl'
    host.querySelector('i')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    await nextTick()
    expect(host.querySelector('i')!.getAttribute('data-dir')).toBe('rtl')
    w.unmount()
  })

  it('lets the prop win over the provider, and the provider over the page', async () => {
    document.documentElement.dir = 'rtl'
    const w = mount(() => h(ConfigProvider, { dir: 'ltr' }, () => [h(Probe), h(Probe, { dir: 'rtl' }), h(Probe, { dir: 'sideways' })]), { attachTo: document.body })
    await nextTick()
    expect(w.findAll('i').map((i) => i.attributes('data-dir'))).toEqual(['ltr', 'rtl', 'ltr'])
    w.unmount()
  })

  it('renders on the server without a document lookup', async () => {
    expect(await renderToString(h(Probe))).toContain('data-dir="none"')
  })
})
