import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, reactive } from 'vue'
import { configureStrictMode } from '../../../lib/contract'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import { NAV_LINK_KEY } from '../NavLink/context'
import SidebarNav, { type SidebarNavGroup } from './SidebarNav.vue'

const deep: SidebarNavGroup[] = [{ items: [{ label: 'A', children: [{ label: 'B', children: [{ label: 'C', href: '/c' }] }] }] }]
const parent: SidebarNavGroup[] = [{ items: [{ label: 'Projects', href: '/projects', children: [{ label: 'Archive', href: '/projects/archive' }] }] }]
const Router = defineComponent({
  props: { to: { type: [String, Object], default: undefined } },
  setup: (p, { slots }) => () => h('a', { href: typeof p.to === 'string' ? p.to : '/obj' }, slots.default?.()),
})

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  configureStrictMode('off')
})
const render = async (props: Record<string, unknown>, global: Record<string, unknown> = {}) => {
  wrapper = mount(SidebarNav, { props: props as never, global, attachTo: document.body }) as VueWrapper
  await nextTick()
  return wrapper
}
const parents = (w: VueWrapper) => w.findAll('[data-slot=sidebar-nav-parent]')
const linkTexts = (w: VueWrapper) => w.findAll('[data-slot=nav-link]').map((l) => l.text())

describe('SidebarNav deeper levels', () => {
  it('renders grandchildren without a ContractError', async () => {
    configureStrictMode('throw')
    const w = await render({ groups: deep })
    await parents(w)[0]!.trigger('click')
    await parents(w)[1]!.trigger('click')
    expect(linkTexts(w)).toEqual(['C'])
    expect(w.findAll('[data-slot=sidebar-nav-children]')).toHaveLength(2)
  })

  it('opens every ancestor of the current link', async () => {
    const w = await render({ groups: deep, current: '/c' })
    expect(linkTexts(w)).toEqual(['C'])
    expect(w.find('[data-slot=nav-link]').attributes('aria-current')).toBe('page')
  })

  it('gives sub-lists with the same labels different ids', async () => {
    const w = await render({
      groups: [{ items: [{ label: 'X', children: [{ label: 'Y', children: [{ label: 'Y', children: [{ label: 'Z', href: '/z' }] }] }] }] }],
      current: '/z',
    })
    const ids = w.findAll('[data-slot=sidebar-nav-children]').map((l) => l.attributes('id'))
    expect(new Set(ids).size).toBe(3)
  })
})

describe('SidebarNav parent with a target', () => {
  it('renders the link and a separate named toggle', async () => {
    const w = await render({ groups: parent })
    expect(linkTexts(w)).toEqual(['Projects'])
    expect(w.find('[data-slot=nav-link]').attributes('href')).toBe('/projects')
    const toggle = w.find('[data-slot=sidebar-nav-toggle]')
    expect(toggle.attributes('aria-label')).toBe('Links under Projects')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(toggle.attributes('aria-controls')).toBe(w.find('[data-slot=sidebar-nav-children]').attributes('id'))
    expect(linkTexts(w)).toEqual(['Projects', 'Archive'])
  })

  it('emits navigate from the parent link', async () => {
    const w = await render({ groups: parent })
    await w.find('[data-slot=nav-link]').trigger('click')
    expect((w.emitted('navigate')![0] as [{ label: string }])[0].label).toBe('Projects')
  })

  it('stays closed when only the parent is current', async () => {
    const w = await render({ groups: parent, current: '/projects' })
    expect(w.find('[data-slot=sidebar-nav-toggle]').attributes('aria-expanded')).toBe('false')
  })

  it('the toggle name is translatable', async () => {
    wrapper = mount(ConfigProvider, { props: { labels: { 'sidebarNav.toggle': 'Unter {label}' } }, slots: { default: () => h(SidebarNav, { groups: parent }) } }) as VueWrapper
    expect(wrapper.find('[data-slot=sidebar-nav-toggle]').attributes('aria-label')).toBe('Unter Projects')
  })

  it('keeps a plain toggle button for a parent without a target', async () => {
    const w = await render({ groups: deep })
    expect(w.find('[data-slot=sidebar-nav-toggle]').exists()).toBe(false)
    expect(parents(w)[0]!.element.tagName).toBe('BUTTON')
  })
})

describe('SidebarNav with an app router and no `current`', () => {
  const app = (path: string) => {
    const route = reactive({ path })
    return { route, global: { config: { globalProperties: { $route: route, $router: { resolve: (to: { name: string }) => ({ path: `/${to.name}` }) } } }, provide: { [NAV_LINK_KEY as symbol]: { as: Router } } } }
  }

  it('opens the group of the route the router is on', async () => {
    const { route, global } = app('/c')
    const w = await render({ groups: deep }, global)
    expect(linkTexts(w)).toEqual(['C'])
    route.path = '/elsewhere'
    await nextTick()
    expect(linkTexts(w)).toEqual([])
  })

  it('resolves an object `to`', async () => {
    const { global } = app('/report')
    const w = await render({ groups: [{ items: [{ label: 'P', children: [{ label: 'R', to: { name: 'report' } }] }] }] }, global)
    expect(linkTexts(w)).toEqual(['R'])
  })
})
