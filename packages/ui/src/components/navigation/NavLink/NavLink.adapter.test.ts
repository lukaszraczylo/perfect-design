import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import Breadcrumb from '../Breadcrumb/Breadcrumb.vue'
import DocsSidebar from '../DocsSidebar/DocsSidebar.vue'
import Pagination from '../Pagination/Pagination.vue'
import SidebarNav from '../SidebarNav/SidebarNav.vue'
import { NAV_IS_ACTIVE_KEY, NAV_LINK_KEY, type NavLinkAdapter } from './context'
import NavLink from './NavLink.vue'

const Router = defineComponent({
  props: { to: { type: [String, Object], default: undefined } },
  setup: (p, { slots }) => () => h('a', { 'data-router': JSON.stringify(p.to), href: '#' }, slots.default?.()),
})
let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})
async function render(component: unknown, props: Record<string, unknown>, provide: Record<symbol, unknown>) {
  wrapper = mount(component as never, { props: props as never, slots: { default: () => 'Text' }, global: { provide }, attachTo: document.body }) as VueWrapper
  await nextTick()
  return wrapper
}
const adapter = (extra: Partial<NavLinkAdapter> = {}) => ({ [NAV_LINK_KEY as symbol]: { as: Router, ...extra } })
const router = (w: VueWrapper) => w.element.matches?.('[data-router]') ? w.element : (w.element as Element).querySelector?.('[data-router]')

describe('NavLink adapter', () => {
  it('renders internal targets with the app link component', async () => {
    const w = await render(NavLink, { to: { name: 'sample' } }, adapter())
    expect(router(w)?.getAttribute('data-router')).toBe('{"name":"sample"}')
  })

  it('passes a path href as `to`', async () => {
    const w = await render(NavLink, { href: '/sample' }, adapter())
    expect(router(w)?.getAttribute('data-router')).toBe('"/sample"')
  })

  it.each(['https://example.com/a', '//example.com/a', '#part', 'mailto:someone@example.com'])('keeps a plain anchor for %s', async (href) => {
    const w = await render(NavLink, { href }, adapter())
    expect(router(w)).toBeFalsy()
    expect(w.attributes('href')).toBe(href)
  })

  it('an explicit `as` wins', async () => {
    const w = await render(NavLink, { href: '/sample', as: 'a' }, adapter())
    expect(router(w)).toBeFalsy()
  })

  it('gives the active check the object target', async () => {
    const seen: unknown[] = []
    const w = await render(NavLink, { to: { name: 'sample' } }, adapter({ isActive: (to) => (seen.push(to), true) }))
    expect(seen).toContainEqual({ name: 'sample' })
    expect(w.attributes('aria-current')).toBe('page')
  })

  it('wins over NAV_IS_ACTIVE_KEY, which still works without an adapter check', async () => {
    const both = await render(NavLink, { href: '/a' }, { [NAV_IS_ACTIVE_KEY as symbol]: () => true, ...adapter({ isActive: () => false }) })
    expect(both.attributes('data-active')).toBeUndefined()
    both.unmount()
    const only = await render(NavLink, { href: '/a' }, { [NAV_IS_ACTIVE_KEY as symbol]: () => true, ...adapter() })
    expect(only.attributes('data-active')).toBe('')
  })

  it('reaches SidebarNav, DocsSidebar, Breadcrumb and Pagination links', async () => {
    const sidebar = await render(SidebarNav, { groups: [{ items: [{ label: 'A', to: '/a' }] }] }, adapter())
    expect(router(sidebar)).toBeTruthy()
    sidebar.unmount()
    const docs = await render(DocsSidebar, { sections: [{ title: 'S', items: [{ label: 'A', to: '/a' }] }] }, adapter())
    expect(router(docs)).toBeTruthy()
    docs.unmount()
    const crumbs = await render(Breadcrumb, { items: [{ label: 'A', to: '/a' }, { label: 'B' }] }, adapter())
    expect(router(crumbs)).toBeTruthy()
    crumbs.unmount()
    const pages = await render(Pagination, { total: 30, pageSize: 10, hrefFor: (p: number) => `/list?page=${p}` }, adapter())
    expect(router(pages)).toBeTruthy()
  })
})
