import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import Tabs from './Tabs.vue'
import TabsContent from './TabsContent.vue'
import TabsList from './TabsList.vue'
import TabsTrigger from './TabsTrigger.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

const tabs = (props: Record<string, unknown> = {}) =>
  h(Tabs, { defaultValue: 'b', ...props }, () => [
    h(TabsList, null, () => ['a', 'b', 'c'].map((v) => h(TabsTrigger, { value: v }, () => v))),
    ...['a', 'b', 'c'].map((v) => h(TabsContent, { value: v }, () => v)),
  ])

async function render(node: () => unknown, pageDir?: 'rtl') {
  const host = document.body.appendChild(document.createElement('div'))
  if (pageDir) host.style.direction = pageDir
  wrapper = mount(defineComponent({ render: node as never }), { attachTo: host })
  await nextTick()
  return wrapper
}

async function leftArrow(w: VueWrapper) {
  const first = w.findAll('[role=tab]')[1]!
  ;(first.element as HTMLElement).focus()
  await first.trigger('keydown', { key: 'ArrowLeft' })
  await new Promise((r) => setTimeout(r, 20))
  return (document.activeElement as HTMLElement).textContent?.trim()
}

describe('Tabs direction', () => {
  it('Left goes to the next tab when the page is right to left and no dir is passed', async () => {
    const w = await render(() => tabs(), 'rtl')
    expect(w.find('[data-slot=tabs]').attributes('dir')).toBe('rtl')
    expect(await leftArrow(w)).toBe('c')
  })

  it('takes the ConfigProvider direction', async () => {
    const w = await render(() => h(ConfigProvider, { dir: 'rtl' }, () => tabs()))
    expect(await leftArrow(w)).toBe('c')
  })

  it('an explicit dir wins over the page', async () => {
    const w = await render(() => tabs({ dir: 'ltr' }), 'rtl')
    expect(w.find('[data-slot=tabs]').attributes('dir')).toBe('ltr')
    expect(await leftArrow(w)).toBe('a')
  })

  it('a left-to-right page keeps the default direction', async () => {
    const w = await render(() => tabs())
    expect(w.find('[data-slot=tabs]').attributes('dir')).toBe('ltr')
    expect(await leftArrow(w)).toBe('a')
  })
})
