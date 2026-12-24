import type { InjectionKey } from 'vue'
import type { PrimitiveProps } from 'reka-ui'

/**
 * Optional app-level active-route predicate. Provide it once (e.g. from vue-router) and every NavLink,
 * SidebarNav and DocsSidebar resolves its active state from the link target:
 * `app.provide(NAV_IS_ACTIVE_KEY, (to) => route.path === to)`.
 */
export type NavIsActive = (target: string) => boolean
export const NAV_IS_ACTIVE_KEY: InjectionKey<NavIsActive> = Symbol('pd-nav-is-active')

export type NavTarget = string | Record<string, unknown>

/** One app-wide router adapter for NavLink, SidebarNav, DocsSidebar, BreadcrumbLink, link-mode Pagination and the PageHeader back link. */
export interface NavLinkAdapter {
  /** Component that renders in-app links and receives `to`, e.g. RouterLink. An explicit `as` / `linkAs` wins. */
  as?: PrimitiveProps['as']
  /** Active check with the link's `to` (string or object) or `href`. Wins over `NAV_IS_ACTIVE_KEY`. */
  isActive?: (to: NavTarget) => boolean
}
export const NAV_LINK_KEY: InjectionKey<NavLinkAdapter> = Symbol('pd-nav-link')

/** The adapter component, when the target is in-app: a `to`, or a root-relative `href`. Other URLs stay plain anchors. */
export function adapterFor(adapter: NavLinkAdapter | undefined, href: string | undefined, to: NavTarget | undefined): PrimitiveProps['as'] | undefined {
  const internal = to !== undefined || (typeof href === 'string' && href.startsWith('/') && !/^\/[/\\]/.test(href))
  return internal ? adapter?.as : undefined
}
