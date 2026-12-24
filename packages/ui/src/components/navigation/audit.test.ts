/**
 * Regression tests for the navigation accessibility / responsiveness / slop audit.
 * Each block pins one fix so it cannot silently return.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, nextTick } from 'vue'
import { configureStrictMode } from '../../lib/contract'
import { ConfigProvider } from '../layout/ConfigProvider'
import { THEME_ACCENTS, useThemeStore } from '../../stores/theme'
import AccentPicker from './AccentPicker/AccentPicker.vue'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './Accordion'
import AppHeader from './AppHeader/AppHeader.vue'
import BackToTop from './BackToTop/BackToTop.vue'
import { Breadcrumb, BreadcrumbLink } from './Breadcrumb'
import DocsSidebar from './DocsSidebar/DocsSidebar.vue'
import { Menubar } from './Menubar'
import MobileNav from './MobileNav/MobileNav.vue'
import { NavigationMenu, NavigationMenuItem, NavigationMenuLink, NavigationMenuList, NavigationMenuViewport } from './NavigationMenu'
import { NAV_IS_ACTIVE_KEY } from './NavLink/context'
import NavLink from './NavLink/NavLink.vue'
import { navLinkVariants } from './NavLink/variants'
import Pagination from './Pagination/Pagination.vue'
import SidebarNav from './SidebarNav/SidebarNav.vue'
import SkipLink from './SkipLink/SkipLink.vue'
import Stepper from './Stepper/Stepper.vue'
import TableOfContents from './TableOfContents/TableOfContents.vue'
import { Tabs, TabsContent, TabsList, TabsTrigger, tabsListVariants, tabsTriggerVariants } from './Tabs'
import ThemeToggle from './ThemeToggle/ThemeToggle.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})
beforeEach(() => localStorage.clear())
const settle = () => new Promise((r) => setTimeout(r, 5))

describe('SidebarNav', () => {
  const groups = [{ label: 'Group', items: [{ label: 'One', href: '/one' }, { label: 'Parent', children: [{ label: 'Child', href: '/c' }] }] }]

  it('group label uses a passing token pair and is not a tracked all-caps label', () => {
    wrapper = mount(SidebarNav, { props: { groups, current: '/c' } })
    const cls = wrapper.get('[data-slot="sidebar-nav-group-label"]').classes()
    expect(cls).toContain('text-sidebar-foreground')
    expect(cls.join(' ')).not.toMatch(/\/60|uppercase|tracking/)
  })

  it('uses logical properties and never forces horizontal overflow', () => {
    wrapper = mount(SidebarNav, { props: { groups, current: '/c' } })
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['border-e', 'max-w-full']))
    expect(wrapper.classes()).not.toContain('border-r')
    const children = wrapper.get('[data-slot="sidebar-nav-children"]').classes()
    expect(children).toEqual(expect.arrayContaining(['ms-4', 'border-s', 'ps-2']))
    expect(children).not.toContain('ml-4')
    expect(wrapper.get('[data-slot="sidebar-nav-parent"] span.flex-1').classes()).toContain('text-start')
  })
})

describe('NavLink', () => {
  it('badge sits at the inline end and the current page is underlined in forced-colors mode', () => {
    wrapper = mount(NavLink, { props: { href: '/a', badge: 3 } })
    expect(wrapper.get('[data-slot="nav-link-badge"]').classes()).toContain('ms-auto')
    expect(navLinkVariants()).toContain('forced-colors:aria-[current=page]:underline')
  })
})

describe('DocsSidebar', () => {
  it('section titles are plain text, so the sidebar cannot break the heading order', () => {
    wrapper = mount(DocsSidebar, { props: { sections: [{ title: 'Guides', items: [{ label: 'A', href: '/a' }] }] } })
    expect(wrapper.find('h1,h2,h3,h4,h5,h6').exists()).toBe(false)
    expect(wrapper.find('section').exists()).toBe(false)
    const title = wrapper.get('[data-slot="docs-sidebar-title"]')
    expect(title.element.tagName).toBe('P')
    expect(title.classes().join(' ')).not.toMatch(/uppercase|tracking/)
    expect(wrapper.get('ul').attributes('aria-labelledby')).toBe(title.attributes('id'))
  })
})

describe('Tabs', () => {
  it('the list scrolls inside itself and triggers keep their size', () => {
    expect(tabsListVariants()).toContain('overflow-x-auto')
    expect(tabsListVariants()).toContain('max-w-full')
    expect(tabsTriggerVariants()).toContain('shrink-0')
  })

  it('uses logical borders for vertical lists and an underline for the active tab in forced colors', () => {
    expect(tabsListVariants({ variant: 'line' })).toContain('data-[orientation=vertical]:border-e')
    expect(tabsListVariants({ variant: 'line' })).not.toContain('border-r')
    expect(tabsTriggerVariants({ variant: 'line' })).toContain('data-[orientation=vertical]:border-e-2')
    expect(tabsTriggerVariants({ variant: 'line' })).not.toMatch(/-mr-px|\bborder-r\b/)
    expect(tabsTriggerVariants({ variant: 'pill' })).toContain('forced-colors:data-[state=active]:underline')
  })

  it('renders the scrollable list with a labelled tablist', () => {
    wrapper = mount(
      defineComponent({
        setup: () => () =>
          h(Tabs, { defaultValue: 'a' }, () => [
            h(TabsList, { 'aria-label': 'Sections' }, () => [h(TabsTrigger, { value: 'a' }, () => 'A')]),
            h(TabsContent, { value: 'a' }, () => 'Panel'),
          ]),
      }),
      { attachTo: document.body },
    )
    const list = document.body.querySelector('[role="tablist"]')!
    expect(list.getAttribute('aria-label')).toBe('Sections')
    expect(list.className).toContain('overflow-x-auto')
  })
})

describe('Accordion', () => {
  const make = (triggerProps: Record<string, unknown> = {}) =>
    mount(
      defineComponent({
        setup: () => () =>
          h(Accordion, { type: 'single', defaultValue: 'a' }, () => [
            h(AccordionItem, { value: 'a' }, () => [h(AccordionTrigger, triggerProps, () => 'Title'), h(AccordionContent, null, () => 'Body')]),
          ]),
      }),
      { attachTo: document.body },
    )

  it('wraps the trigger in an h3 by default and honours headingLevel', () => {
    wrapper = make()
    expect(document.body.querySelector('[data-slot="accordion-header"]')!.tagName).toBe('H3')
    wrapper.unmount()
    wrapper = make({ headingLevel: 2 })
    expect(document.body.querySelector('[data-slot="accordion-header"]')!.tagName).toBe('H2')
  })

  it('falls back to h3 for an invalid heading level', () => {
    wrapper = make({ headingLevel: 9 })
    expect(document.body.querySelector('[data-slot="accordion-header"]')!.tagName).toBe('H3')
  })

  it('aligns trigger text to the start edge and turns the animation off for reduced motion', () => {
    wrapper = make()
    const trigger = document.body.querySelector('[data-slot="accordion-trigger"]')!
    expect(trigger.className).toContain('text-start')
    expect(trigger.className).not.toContain('text-left')
    expect(document.body.querySelector('[data-slot="accordion-content"]')!.className).toContain('motion-reduce:animate-none')
  })
})

describe('Breadcrumb', () => {
  it('ellipsis stays a 24px target and grows on coarse pointers', async () => {
    wrapper = mount(Breadcrumb, { props: { maxItems: 2, items: [{ label: 'A', href: '/a' }, { label: 'B', href: '/b' }, { label: 'C' }] } })
    const btn = wrapper.get('[data-slot="breadcrumb-ellipsis"]')
    expect(btn.classes()).toEqual(expect.arrayContaining(['size-6', 'pointer-coarse:size-10']))
    expect(btn.attributes('aria-label')).toBe('Show 1 hidden item')
  })
})

describe('Pagination', () => {
  const mk = (props: Record<string, unknown>) => {
    wrapper = mount(Pagination, { props, attachTo: document.body })
    return wrapper
  }

  it('moves focus off a Next button that just became disabled', async () => {
    const w = mk({ total: 30, pageSize: 10, defaultPage: 2 })
    const next = w.get('[data-slot="pagination-next"]')
    ;(next.element as HTMLElement).focus()
    await next.trigger('click')
    await flushPromises()
    expect(w.get('[data-slot="pagination-next"]').attributes('disabled')).toBeDefined()
    expect(document.activeElement).toBe(w.get('[data-slot="pagination-prev"]').element)
  })

  it('moves focus to Next when Previous becomes disabled on page one', async () => {
    const w = mk({ total: 30, pageSize: 10, defaultPage: 2 })
    const prev = w.get('[data-slot="pagination-prev"]')
    ;(prev.element as HTMLElement).focus()
    await prev.trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(w.get('[data-slot="pagination-next"]').element)
  })

  it('leaves focus alone when the pressed button stays enabled', async () => {
    const w = mk({ total: 50, pageSize: 10, defaultPage: 2 })
    const next = w.get('[data-slot="pagination-next"]')
    ;(next.element as HTMLElement).focus()
    await next.trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(next.element)
  })

  it('page numbers are tabular, the row wraps and labels can name the landmark', () => {
    const w = mk({ total: 100, labels: { nav: 'Results pages' } })
    expect(w.attributes('aria-label')).toBe('Results pages')
    expect(w.classes()).toContain('flex-wrap')
    expect(w.get('[data-slot="pagination-page"]').classes()).toContain('tabular-nums')
    expect(w.get('[data-slot="pagination-summary"]').classes()).toContain('tabular-nums')
  })
})

describe('Stepper', () => {
  const steps = [{ title: 'One' }, { title: 'Two' }, { title: 'Three' }]

  it('horizontal: only the current title is visible on narrow screens, the rest stay readable by assistive tech', () => {
    wrapper = mount(Stepper, { props: { steps, current: 1 } })
    const texts = wrapper.findAll('[data-slot="stepper-text"]')
    expect(texts[0].classes()).toContain('max-sm:sr-only')
    expect(texts[1].classes()).not.toContain('max-sm:sr-only')
    expect(texts[2].classes()).toContain('max-sm:sr-only')
    expect(texts[0].text()).toContain('One')
  })

  it('vertical keeps every title visible and uses a logical connector offset', () => {
    wrapper = mount(Stepper, { props: { steps, current: 1, orientation: 'vertical' } })
    for (const t of wrapper.findAll('[data-slot="stepper-text"]')) expect(t.classes()).not.toContain('max-sm:sr-only')
    const sep = wrapper.get('[data-slot="stepper-separator"]').classes()
    expect(sep).toContain('ms-3.75')
    expect(sep.join(' ')).not.toMatch(/ml-\[/)
  })

  it('clickable steps align text to the start edge', () => {
    wrapper = mount(Stepper, { props: { steps, current: 0, clickable: true } })
    expect(wrapper.get('[data-slot="stepper-trigger"]').classes()).toContain('text-start')
  })
})

describe('TableOfContents', () => {
  it('uses logical borders and padding and no tracked all-caps title', () => {
    wrapper = mount(TableOfContents, { props: { items: [{ id: 'a', label: 'A', level: 2 }, { id: 'b', label: 'B', level: 3 }] } })
    const link = wrapper.findAll('[data-slot="table-of-contents-link"]')
    expect(link[0].classes()).toEqual(expect.arrayContaining(['border-s-2', 'pe-2', 'ps-3', '-ms-px']))
    expect(link[1].classes()).toContain('ps-6')
    expect(link[0].classes().join(' ')).not.toMatch(/\bpl-|\bpr-|border-l/)
    expect(wrapper.get('ul').classes()).toContain('border-s')
    expect(wrapper.get('[data-slot="table-of-contents-title"]').classes().join(' ')).not.toMatch(/uppercase|tracking/)
  })
})

describe('SkipLink and BackToTop', () => {
  it('SkipLink appears at the start edge', () => {
    wrapper = mount(SkipLink)
    expect(wrapper.classes()).toContain('focus:start-3')
    expect(wrapper.classes()).not.toContain('focus:left-3')
  })

  it('BackToTop is anchored to the end corner and its fade respects reduced motion', async () => {
    Object.defineProperty(window, 'scrollY', { value: 1000, configurable: true })
    wrapper = mount(BackToTop, { props: { threshold: 10 }, attachTo: document.body })
    window.dispatchEvent(new Event('scroll'))
    await flushPromises()
    const btn = wrapper.get('[data-slot="back-to-top"]')
    expect(btn.classes()).toEqual(expect.arrayContaining(['end-6', 'motion-reduce:animate-none']))
    expect(btn.classes()).not.toContain('right-6')
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
  })
})

describe('ThemeToggle', () => {
  it('the accessible name contains the visible mode text (WCAG 2.5.3)', () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    for (const mode of ['light', 'dark', 'system'] as const) {
      useThemeStore().setMode(mode)
      wrapper = mount(ThemeToggle, { props: { variant: 'button' }, global: { plugins: [pinia] } })
      const visible = wrapper.get('[data-slot="theme-toggle-label"]').text()
      expect(wrapper.attributes('aria-label')!.toLowerCase()).toContain(visible.toLowerCase())
      expect(wrapper.attributes('aria-pressed')).toBeUndefined()
      wrapper.unmount()
    }
    wrapper = undefined
  })
})

describe('AccentPicker', () => {
  const make = (props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) => {
    const pinia = createPinia()
    setActivePinia(pinia)
    wrapper = mount(AccentPicker, { props, attrs, global: { plugins: [pinia] }, attachTo: document.body })
    return { w: wrapper, store: useThemeStore() }
  }

  it('every offered accent gets a name and a swatch class without hard-coding the list', () => {
    const { w } = make()
    const swatches = w.findAll('[data-slot="accent-picker-swatch"]')
    expect(swatches).toHaveLength(THEME_ACCENTS.length)
    for (const s of swatches) {
      expect(s.attributes('aria-label')).toBeTruthy()
      expect(s.classes().some((c) => c.startsWith('bg-'))).toBe(true)
      expect(s.classes()).toContain('forced-color-adjust-none')
    }
  })

  it('Left and Right follow the reading direction', async () => {
    const { w, store } = make({}, { style: 'direction: rtl' })
    const first = THEME_ACCENTS[0]
    store.setAccent(first)
    await w.get('[data-slot="accent-picker-swatch"]').trigger('keydown', { key: 'ArrowLeft' })
    await settle()
    expect(store.accent).toBe(THEME_ACCENTS[1])
    await w.findAll('[data-slot="accent-picker-swatch"]')[1].trigger('keydown', { key: 'ArrowRight' })
    expect(store.accent).toBe(first)
  })

  it('Left and Right keep their LTR meaning without rtl', async () => {
    const { w, store } = make()
    store.setAccent(THEME_ACCENTS[0])
    await w.get('[data-slot="accent-picker-swatch"]').trigger('keydown', { key: 'ArrowRight' })
    expect(store.accent).toBe(THEME_ACCENTS[1])
  })
})

describe('AppHeader and MobileNav', () => {
  const slots = { brand: '<b>Brand</b>', nav: '<a href="/a">A</a>', actions: '<button>Go</button>', mobile: '<a href="/a" class="m-a">A</a>' }

  it('has an opaque surface with a border and no backdrop blur', () => {
    wrapper = mount(AppHeader, { slots })
    const cls = wrapper.classes().join(' ')
    expect(cls).toContain('bg-background')
    expect(cls).toContain('border-b')
    expect(cls).not.toMatch(/blur|\/90|\/70|supports-/)
  })

  it('the menu button keeps one name while aria-expanded carries the state', async () => {
    wrapper = mount(AppHeader, { slots, attachTo: document.body })
    const btn = () => document.body.querySelector<HTMLElement>('[data-slot="app-header-menu-button"]')!
    expect(btn().getAttribute('aria-label')).toBe('Menu')
    await settle()
    btn().click()
    await flushPromises()
    expect(btn().getAttribute('aria-label')).toBe('Menu')
    expect(btn().getAttribute('aria-expanded')).toBe('true')
  })

  it('menuLabel overrides the button name and the actions slot uses ms-auto', () => {
    wrapper = mount(AppHeader, { props: { menuLabel: 'Site menu' }, slots })
    expect(wrapper.get('[data-slot="app-header-menu-button"]').attributes('aria-label')).toBe('Site menu')
    expect(wrapper.get('[data-slot="app-header-actions"]').classes()).toContain('ms-auto')
  })

  it('closes the mobile panel when the viewport grows to the desktop breakpoint', async () => {
    let handler: ((e: { matches: boolean }) => void) | undefined
    const removeEventListener = vi.fn()
    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      addEventListener: (_: string, fn: typeof handler) => (handler = fn),
      removeEventListener,
    }) as never
    wrapper = mount(AppHeader, { props: { mobileOpen: undefined }, slots, attachTo: document.body })
    await settle()
    document.body.querySelector<HTMLElement>('[data-slot="app-header-menu-button"]')!.click()
    await flushPromises()
    expect(document.body.querySelector('[data-slot="mobile-nav"]')).not.toBeNull()
    handler?.({ matches: false })
    await flushPromises()
    expect(document.body.querySelector('[data-slot="mobile-nav"]')).not.toBeNull()
    handler?.({ matches: true })
    await flushPromises()
    expect(document.body.querySelector('[data-slot="mobile-nav"]')).toBeNull()
    wrapper.unmount()
    wrapper = undefined
    expect(removeEventListener).toHaveBeenCalled()
    // @ts-expect-error restore the jsdom default (no matchMedia)
    delete window.matchMedia
  })

  it('a panel that renders already open does not take focus, but still closes on Escape', async () => {
    const outside = document.createElement('button')
    document.body.append(outside)
    outside.focus()
    wrapper = mount(MobileNav, { props: { defaultOpen: true }, slots: { default: '<a href="/a">A</a>' }, attachTo: document.body })
    await flushPromises()
    expect(document.activeElement).toBe(outside)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(document.body.querySelector('[data-slot="mobile-nav"]')).toBeNull()
  })

  it('later opens still move focus in', async () => {
    wrapper = mount(MobileNav, { props: { open: false }, slots: { default: '<a href="/a" class="first">A</a>' }, attachTo: document.body })
    await wrapper.setProps({ open: true })
    await flushPromises()
    expect(document.activeElement).toBe(document.body.querySelector('.first'))
  })

  it('sheet and dropdown use logical edges, scroll containment and reduced motion', async () => {
    wrapper = mount(MobileNav, { props: { open: true, variant: 'sheet' }, attachTo: document.body })
    await flushPromises()
    const sheet = document.body.querySelector<HTMLElement>('[data-slot="mobile-nav"]')!.className
    expect(sheet).toContain('start-0')
    expect(sheet).toContain('border-e')
    expect(sheet).toContain('rtl:animate-ds-slide-in-right')
    expect(sheet).toContain('overscroll-contain')
    expect(sheet).toContain('motion-reduce:animate-none')
    expect(sheet).not.toMatch(/\bleft-0|border-r|85vw/)
    expect(document.body.querySelector('[data-slot="mobile-nav-overlay"]')!.className).toContain('motion-reduce:animate-none')
    await wrapper.setProps({ variant: 'dropdown' })
    expect(document.body.querySelector<HTMLElement>('[data-slot="mobile-nav"]')!.className).toContain('overscroll-contain')
  })
})

describe('NavigationMenu and Menubar', () => {
  it('the list wraps instead of overflowing and the viewport anchors to the start edge', () => {
    wrapper = mount(NavigationMenu, { slots: { default: () => h(NavigationMenuList) }, attrs: { 'aria-label': 'Test' }, attachTo: document.body })
    expect(document.body.querySelector('[data-slot="navigation-menu-list"]')!.className).toContain('flex-wrap')
    const viewport = document.body.querySelector('[data-slot="navigation-menu-viewport-wrapper"]')!.className
    expect(viewport).toContain('start-0')
    expect(viewport).not.toMatch(/\bleft-/)
  })

  it('the standalone viewport part renders', () => {
    wrapper = mount(defineComponent({ setup: () => () => h(NavigationMenu, { viewport: false }, () => [h(NavigationMenuList), h(NavigationMenuViewport)]) }), { attachTo: document.body })
    expect(document.body.querySelector('[data-slot="navigation-menu-viewport-wrapper"]')).not.toBeNull()
  })

  it('Menubar scrolls inside itself on narrow screens', () => {
    wrapper = mount(Menubar, { attrs: { 'aria-label': 'Bar' } })
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['max-w-full', 'overflow-x-auto']))
  })
})

describe('links, sheets, scroll containers and overflow', () => {
  afterEach(() => {
    configureStrictMode('off')
    vi.unstubAllGlobals()
    history.replaceState(null, '', '/')
  })
  const show = (component: unknown, options: Record<string, unknown> = {}) => (wrapper = mount(component as never, { attachTo: document.body, ...options }) as VueWrapper)
  const q = <T extends HTMLElement = HTMLElement>(s: string) => document.body.querySelector<T>(s)!
  const all = <T extends HTMLElement = HTMLElement>(s: string) => [...document.body.querySelectorAll<T>(s)]

  /** Behaves like vue-router's RouterLink on the current route: it sets `href` and `aria-current` on its own anchor. */
  const RouteLink = defineComponent({
    props: { to: { type: [String, Object], required: true } },
    setup: (props, { slots }) => () => {
      const href = typeof props.to === 'string' ? props.to : `/${String((props.to as { name?: string }).name)}`
      return h('a', { href, 'aria-current': href === '/here' ? 'page' : undefined, class: 'route' }, slots.default?.())
    },
  })

  describe('AppHeader sheet (N1, N3)', () => {
    it('teleports the sheet and its overlay to body, outside the header', async () => {
      show(AppHeader, { props: { mobileVariant: 'sheet', mobileOpen: true, sticky: true }, slots: { mobile: '<a href="/a">A</a>' } })
      await flushPromises()
      const panel = q('[data-slot="mobile-nav"]')
      expect(panel.closest('header')).toBeNull()
      expect(q('[data-slot="mobile-nav-overlay"]').parentElement).toBe(document.body)
      expect(panel.parentElement).toBe(document.body)
    })

    it('keeps the dropdown inside the header', () => {
      show(AppHeader, { props: { mobileOpen: true }, slots: { mobile: '<a href="/a">A</a>' } })
      expect(q('[data-slot="mobile-nav"]').closest('header')).not.toBeNull()
    })

    it('a standalone MobileNav sheet stays in place unless `teleport` is set', async () => {
      const w = show(MobileNav, { props: { open: true, variant: 'sheet' } })
      expect((w.element.parentElement as Element).contains(q('[data-slot="mobile-nav"]'))).toBe(true)
      await w.setProps({ teleport: true })
      await flushPromises()
      expect(q('[data-slot="mobile-nav"]').parentElement).toBe(document.body)
    })
  })

  describe('router link state (N2)', () => {
    const current = (s = 'a.route') => q(s).getAttribute('aria-current')

    it('NavLink keeps the aria-current of the component rendered with `as`', () => {
      show(NavLink, { props: { as: RouteLink, to: '/here' }, slots: { default: 'Here' } })
      expect(current()).toBe('page')
    })

    it('NavLink keeps the aria-current of an `as-child` link', () => {
      show(NavLink, { props: { asChild: true }, slots: { default: () => h(RouteLink, { to: '/here' }, () => 'Here') } })
      expect(current()).toBe('page')
    })

    it('SidebarNav with a router `linkAs` keeps it', () => {
      show(SidebarNav, { props: { linkAs: RouteLink, groups: [{ items: [{ label: 'Here', to: '/here' }] }] } })
      expect(current()).toBe('page')
    })

    it('an explicit `active=false` still wins over the component', () => {
      show(NavLink, { props: { as: RouteLink, to: '/here', active: false }, slots: { default: 'Here' } })
      expect(current()).toBeNull()
    })

    const menu = (props: Record<string, unknown>, content: () => unknown) =>
      defineComponent({
        setup: () => () =>
          h(NavigationMenu, { 'aria-label': 'Main' }, () => h(NavigationMenuList, null, () => h(NavigationMenuItem, null, () => h(NavigationMenuLink, props, content)))),
      })

    it('NavigationMenuLink as-child keeps it', async () => {
      show(menu({ asChild: true }, () => h(RouteLink, { to: '/here' }, () => 'Here')))
      await flushPromises()
      expect(current()).toBe('page')
      expect(q('a.route').getAttribute('data-slot')).toBe('navigation-menu-link')
    })

    it('NavigationMenuLink with a component `as` keeps it', async () => {
      show(menu({ as: RouteLink, to: '/here' }, () => 'Here'))
      await flushPromises()
      expect(current()).toBe('page')
      expect(q('a.route').textContent).toBe('Here')
    })

    it('NavigationMenuLink `active` still marks the child', async () => {
      show(menu({ asChild: true, active: true }, () => h(RouteLink, { to: '/other' }, () => 'Other')))
      await flushPromises()
      expect(current()).toBe('page')
    })
  })

  describe('SidebarNav (N4, prefix match, safeHref, F2)', () => {
    const groups = [{ items: [{ label: 'Users', href: '/users', children: [{ label: 'List', href: '/users/list' }] }, { label: 'Projects', href: '/projects' }] }]
    const activeLabels = () => all('[aria-current="page"]').map((e) => e.textContent?.trim())

    it('opens the parent of a child the injected predicate marks active', () => {
      show(SidebarNav, { props: { groups }, global: { provide: { [NAV_IS_ACTIVE_KEY as symbol]: (to: string) => to === '/users/list' } } })
      expect(q('[data-slot="sidebar-nav-parent"]').getAttribute('aria-expanded')).toBe('true')
      expect(activeLabels()).toEqual(['List'])
    })

    it('matches exactly by default', () => {
      show(SidebarNav, { props: { groups, current: '/projects/3' } })
      expect(activeLabels()).toEqual([])
    })

    it('`match="prefix"` marks the longest matching item only', async () => {
      const items = [{ label: 'Home', href: '/' }, { label: 'Projects', href: '/projects' }, { label: 'New', href: '/projects/new' }, { label: 'Pro', href: '/pro' }]
      const w = show(SidebarNav, { props: { groups: [{ items }], current: '/projects/3?tab=a', match: 'prefix' } })
      expect(activeLabels()).toEqual(['Projects'])
      await w.setProps({ current: '/projects/new' })
      expect(activeLabels()).toEqual(['New'])
      await w.setProps({ current: '/elsewhere' })
      expect(activeLabels()).toEqual([])
    })

    it('drops script URLs from data-driven links', () => {
      show(SidebarNav, { props: { groups: [{ items: [{ label: 'Bad', href: 'javascript:alert(1)' }, { label: 'Bad to', to: 'java\tscript:alert(1)' }] }] } })
      show(DocsSidebar, { props: { sections: [{ title: 'S', items: [{ label: 'Bad', href: 'javascript:alert(1)' }] }] } })
      show(Breadcrumb, { props: { items: [{ label: 'Bad', href: 'javascript:alert(1)' }, { label: 'Here' }] } })
      for (const a of all('a')) expect(a.getAttribute('href') ?? '').not.toMatch(/script/i)
    })

    it('fills the AppShell sidebar and drops its own border there, unless the class sets them', () => {
      const w = show(SidebarNav, { props: { groups } })
      expect(w.classes()).toEqual(expect.arrayContaining(['w-60', 'border-e', 'in-data-[slot=app-shell-sidebar]:w-full', 'in-data-[slot=app-shell-sidebar]:border-e-0']))
      w.unmount()
      const own = show(SidebarNav, { props: { groups }, attrs: { class: 'w-40 border-e-2' } })
      expect(own.classes().join(' ')).not.toContain('app-shell-sidebar')
    })
  })

  describe('object `to` on a plain anchor (N10)', () => {
    it.each([
      ['NavLink', NavLink, 'NavLink'],
      ['BreadcrumbLink', BreadcrumbLink, 'BreadcrumbLink'],
    ])('%s raises requires-href', async (_n, component, owner) => {
      configureStrictMode('throw')
      const errors: unknown[] = []
      show(component, { props: { to: { name: 'a' } }, slots: { default: 'A' }, global: { config: { errorHandler: (e: unknown) => errors.push(e) } } })
      await flushPromises()
      expect(errors.map(String).join()).toMatch(new RegExp(`${owner}.*href`))
    })
  })

  describe('Menubar on touch (N5)', () => {
    it('lets the bar grow around the 44px triggers', () => {
      show(Menubar, { attrs: { 'aria-label': 'App' } })
      expect(q('[data-slot="menubar"]').className).toContain('pointer-coarse:h-auto')
    })
  })

  describe('Pagination (N6, link mode)', () => {
    it('keeps the requested page while the total is still loading', async () => {
      const w = show(Pagination, { props: { page: 3, total: 0 } })
      expect(w.emitted('update:page')).toBeUndefined()
      await w.setProps({ total: 100 })
      expect(w.emitted('update:page')).toBeUndefined()
      expect(q('[aria-current="page"]').textContent?.trim()).toBe('3')
    })

    const hrefFor = (p: number) => `/items?page=${p}`

    it('renders pages and arrows as links', () => {
      show(Pagination, { props: { total: 50, page: 2, hrefFor } })
      expect(all('[data-slot="pagination-page"]').map((a) => [a.tagName, a.getAttribute('href')])).toContainEqual(['A', '/items?page=3'])
      expect(q('[data-slot="pagination-prev"]').getAttribute('href')).toBe('/items?page=1')
      expect(q('[data-slot="pagination-next"]').getAttribute('href')).toBe('/items?page=3')
      expect(q('[data-slot="pagination-last"]').getAttribute('href')).toBe('/items?page=5')
      expect(q('[aria-current="page"]').getAttribute('href')).toBe('/items?page=2')
      expect(q('[data-slot="pagination-next"]').hasAttribute('type')).toBe(false)
    })

    it('leaves unavailable arrows as disabled buttons', () => {
      show(Pagination, { props: { total: 50, page: 1, hrefFor } })
      const prev = q<HTMLButtonElement>('[data-slot="pagination-prev"]')
      expect(prev.tagName).toBe('BUTTON')
      expect(prev.disabled).toBe(true)
      wrapper!.unmount()
      show(Pagination, { props: { total: 50, hrefFor, disabled: true } })
      expect(all('a')).toEqual([])
    })

    it('emits on a plain click, not on a modified one', async () => {
      const w = show(Pagination, { props: { total: 50, page: 2, hrefFor } })
      const next = q('[data-slot="pagination-next"]')
      const stop = (e: Event) => e.preventDefault()
      document.addEventListener('click', stop)
      next.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }))
      next.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 1 }))
      expect(w.emitted('update:page')).toBeUndefined()
      next.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
      document.removeEventListener('click', stop)
      expect(w.emitted('update:page')).toEqual([[3]])
    })

    it('passes `to` to `linkAs`', () => {
      show(Pagination, { props: { total: 50, hrefFor, linkAs: RouteLink } })
      expect(q('[data-slot="pagination-next"]').getAttribute('href')).toBe('/items?page=2')
      expect(q('[data-slot="pagination-next"]').className).toContain('route')
    })

    it('drops a script URL', () => {
      show(Pagination, { props: { total: 50, hrefFor: () => 'javascript:alert(1)' } })
      for (const a of all('a')) expect(a.hasAttribute('href')).toBe(false)
    })
  })

  describe('Stepper on narrow screens (N7)', () => {
    it('wraps a horizontal list instead of widening the page', () => {
      const w = show(Stepper, { props: { steps: [{ title: 'A' }, { title: 'B' }] } })
      expect(w.classes()).toContain('max-sm:flex-wrap')
    })
  })

  class FakeIO {
    static instances: FakeIO[] = []
    observed: Element[] = []
    constructor(
      _cb: unknown,
      public opts?: IntersectionObserverInit,
    ) {
      FakeIO.instances.push(this)
    }
    observe(el: Element) {
      this.observed.push(el)
    }
    unobserve() {}
    disconnect() {}
  }
  const items = [{ id: 'a', label: 'A' }]
  const heading = () => {
    const el = document.createElement('h2')
    el.id = 'a'
    el.scrollIntoView = vi.fn()
    document.body.appendChild(el)
    return el
  }
  const tick = async () => {
    await new Promise((r) => setTimeout(r, 0))
    await flushPromises()
  }

  describe('TableOfContents (N8, N9, target)', () => {
    it('starts tracking headings that render after mount and follows replaced ones', async () => {
      FakeIO.instances = []
      vi.stubGlobal('IntersectionObserver', FakeIO)
      show(TableOfContents, { props: { items } })
      await flushPromises()
      const first = heading()
      await tick()
      expect(FakeIO.instances.at(-1)?.observed).toEqual([first])
      first.remove()
      const second = heading()
      await tick()
      expect(FakeIO.instances.at(-1)?.observed).toEqual([second])
    })

    it.each([{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }])('leaves a click with %o to the browser', async (init) => {
      heading()
      const w = show(TableOfContents, { props: { items } })
      const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init })
      // Read the component's decision, then stop jsdom from following the link in a later test.
      let prevented: boolean | undefined
      const record = (e: Event) => {
        prevented = e.defaultPrevented
        e.preventDefault()
      }
      document.addEventListener('click', record)
      await settle()
      q('a[href="#a"]').dispatchEvent(event)
      document.removeEventListener('click', record)
      expect(prevented).toBe(false)
      expect(w.emitted('select')).toBeUndefined()
    })

    it('does not rewrite a hash route', async () => {
      heading()
      history.replaceState(null, '', '/#/guide')
      show(TableOfContents, { props: { items } })
      await settle()
      q('a[href="#a"]').click()
      await nextTick()
      expect(location.hash).toBe('#/guide')
    })

    it('observes inside `target`', async () => {
      FakeIO.instances = []
      vi.stubGlobal('IntersectionObserver', FakeIO)
      const box = document.body.appendChild(document.createElement('div'))
      box.id = 'box'
      box.appendChild(heading())
      show(TableOfContents, { props: { items, target: '#box' } })
      await flushPromises()
      expect(FakeIO.instances.at(-1)?.opts?.root).toBe(box)
    })
  })

  describe('BackToTop target', () => {
    it('follows and scrolls the given container', async () => {
      const box = document.body.appendChild(document.createElement('div'))
      box.id = 'box'
      box.scrollTo = vi.fn() as never
      show(BackToTop, { props: { target: '#box', threshold: 10 } })
      expect(document.body.querySelector('[data-slot="back-to-top"]')).toBeNull()
      box.scrollTop = 100
      box.dispatchEvent(new Event('scroll'))
      await nextTick()
      await settle()
      q('[data-slot="back-to-top"]').click()
      expect(box.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
    })

    it('accepts an element and ignores an invalid selector', async () => {
      const box = document.body.appendChild(document.createElement('div'))
      box.scrollTop = 500
      const w = show(BackToTop, { props: { target: box } })
      await nextTick()
      expect(document.body.querySelector('[data-slot="back-to-top"]')).not.toBeNull()
      await w.setProps({ target: '[' })
      expect(document.body.querySelector('[data-slot="back-to-top"]')).toBeNull()
    })
  })

  describe('Tabs overflow (N11)', () => {
    it('scrolls the selected tab into the list', async () => {
      const rect = (left: number, right: number) => ({ left, right }) as DOMRect
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
        if (this.dataset.slot === 'tabs-list') return rect(0, 300)
        return this.textContent === 'Last' ? rect(900, 980) : rect(0, 80)
      })
      const C = defineComponent({
        setup: () => () =>
          h(Tabs, { defaultValue: 'z' }, () => [
            h(TabsList, { 'aria-label': 'Sections' }, () => [h(TabsTrigger, { value: 'a' }, () => 'First'), h(TabsTrigger, { value: 'z' }, () => 'Last')]),
            h(TabsContent, { value: 'a' }, () => '1'),
            h(TabsContent, { value: 'z' }, () => '2'),
          ]),
      })
      show(C)
      await tick()
      expect(q('[data-slot="tabs-list"]').scrollLeft).toBe(680)
    })
  })

  describe('Breadcrumb ellipsis (N12, F11)', () => {
    const crumbs = [{ label: 'A', href: '/a' }, { label: 'B', href: '/b' }, { label: 'C', href: '/c' }, { label: 'D' }]

    it('moves focus to the first revealed link', async () => {
      show(Breadcrumb, { props: { items: crumbs, maxItems: 2 } })
      await settle()
      q('[data-slot="breadcrumb-ellipsis"]').click()
      await flushPromises()
      expect(document.activeElement?.textContent?.trim()).toBe('B')
    })

    it('takes plural forms from `labels` and from ConfigProvider', () => {
      show(Breadcrumb, { props: { items: crumbs, maxItems: 2, labels: { showHidden: 'Reveal {count}' } } })
      expect(q('[data-slot="breadcrumb-ellipsis"]').getAttribute('aria-label')).toBe('Reveal 2')
      wrapper!.unmount()
      const C = defineComponent({
        setup: () => () =>
          h(ConfigProvider, { locale: 'pl', labels: { 'breadcrumb.showHidden': 'other {count}', 'breadcrumb.showHiddenFew': 'few {count}' } }, () => h(Breadcrumb, { items: crumbs, maxItems: 2 })),
      })
      show(C)
      expect(q('[data-slot="breadcrumb-ellipsis"]').getAttribute('aria-label')).toBe('few 2')
    })

    it('names a compound-mode ellipsis from ConfigProvider', async () => {
      const { BreadcrumbEllipsis } = await import('./Breadcrumb')
      const C = defineComponent({ setup: () => () => h(ConfigProvider, { labels: { 'breadcrumb.ellipsis': 'Mehr' } }, () => h(BreadcrumbEllipsis)) })
      show(C)
      expect(q('[data-slot="breadcrumb-ellipsis"]').getAttribute('aria-label')).toBe('Mehr')
    })
  })
})
