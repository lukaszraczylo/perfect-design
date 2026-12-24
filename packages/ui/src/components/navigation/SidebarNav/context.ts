import type { InjectionKey } from 'vue'
import type { PrimitiveProps } from 'reka-ui'
import type { NavLinkSize } from '../NavLink/variants'
import type { SidebarNavItem } from './SidebarNav.vue'

export interface SidebarNavContext {
  collapsed: boolean
  linkAs: PrimitiveProps['as'] | undefined
  linkSize: NavLinkSize
  childSize: NavLinkSize
  tile: boolean
  tileClass: string | undefined
  toggleLabel: (label: string) => string
  listId: (group: number, path: readonly string[]) => string
  keyOf: (item: SidebarNavItem) => string
  isActive: (item: SidebarNavItem) => boolean | undefined
  isOpen: (group: number, path: readonly string[], item: SidebarNavItem) => boolean
  toggle: (group: number, path: readonly string[], item: SidebarNavItem) => void
  navigate: (item: SidebarNavItem, event: MouseEvent) => void
}
export const SIDEBAR_NAV_KEY: InjectionKey<SidebarNavContext> = Symbol('pd-sidebar-nav')
