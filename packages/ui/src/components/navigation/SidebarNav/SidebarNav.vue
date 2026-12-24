<script setup lang="ts">
import { computed, getCurrentInstance, inject, onMounted, provide, reactive, useId } from 'vue'
import type { IconDefinition } from '../../../lib/icons-tools'
import type { PrimitiveProps } from 'reka-ui'
import { cn } from '../../../lib/cn'
import { requireText, violation } from '../../../lib/contract'
import type { BaseProps } from '../../../lib/types'
import { mergeLabels } from '../../../lib/plural'
import { useConfigLabels, useConfigText } from '../../layout/ConfigProvider/config'
import { adapterFor, NAV_IS_ACTIVE_KEY, NAV_LINK_KEY } from '../NavLink/context'
import type { NavLinkSize } from '../NavLink/variants'
import { checkNavItems, hasListener } from '../contract'
import { SIDEBAR_NAV_KEY } from './context'
import SidebarNavEntry from './SidebarNavEntry.vue'
import {
  SIDEBAR_NAV_SIZES,
  SIDEBAR_NAV_VARIANTS,
  SIDEBAR_RAIL_TILE,
  sidebarNavGroupLabelVariants,
  sidebarNavVariants,
  type SidebarNavSize,
  type SidebarNavVariant,
} from './variants'

export interface SidebarNavItem {
  /** Stable key; falls back to the label. */
  id?: string
  label: string
  href?: string
  to?: string | Record<string, unknown>
  icon?: IconDefinition
  badge?: string | number
  /** Explicit active state; otherwise matched against `current` or the injected predicate. */
  active?: boolean
  disabled?: boolean
  /** Nested links to any depth, shown in collapsible sub-lists (hidden in collapsed mode). A parent with a target stays a link. */
  children?: SidebarNavItem[]
}

export interface SidebarNavGroup {
  id?: string
  /** Optional heading shown above the items (hidden in collapsed mode). */
  label?: string
  items: SidebarNavItem[]
}

export interface SidebarNavProps extends BaseProps {
  groups: SidebarNavGroup[]
  /** Icons-only presentation with the label as `title` tooltip. */
  collapsed?: boolean
  /** Current location (path or href). An item whose `to`/`href` equals it is active, unless it sets `active` itself. */
  current?: string
  /** How `current` is matched: `exact` (default), or `prefix`, where the longest target that is a path prefix of `current` is active. */
  match?: 'exact' | 'prefix'
  /** Element/component used for links, e.g. RouterLink (receives `to`). */
  linkAs?: PrimitiveProps['as']
  /** Accessible name of the navigation landmark. */
  label?: string
  /** `default`, `compact` (denser and narrower) or `rail` (icon above a short label in a narrow strip). Unknown values fall back to `default`. */
  variant?: SidebarNavVariant
  /** Height of the links: `sm`, `md` (default) or `lg`. Sub-items are one step smaller. Unknown values fall back to `md`. */
  size?: SidebarNavSize
  /** Built-in text. `toggle` names the button beside a parent link; `{label}` is the parent label. */
  labels?: Partial<typeof DEFAULT_LABELS>
}

const DEFAULT_LABELS = { toggle: 'Links under {label}' }

const props = withDefaults(defineProps<SidebarNavProps>(), { label: undefined, match: 'exact', linkAs: undefined, variant: 'default', size: 'md' })
const builtIn = useConfigText('sidebarNav', props, { label: 'Sidebar' })
const emit = defineEmits<{
  navigate: [item: SidebarNavItem, event: MouseEvent]
  'update:collapsed': [collapsed: boolean]
}>()
defineSlots<{ header?: (p: { collapsed: boolean }) => unknown; footer?: (p: { collapsed: boolean }) => unknown }>()

const hasAction = hasListener('navigate')
onMounted(() => {
  requireText('SidebarNav', 'label', builtIn.value.label, 'It names the navigation landmark, for example "Project".')
  const groups: unknown = props.groups
  if (!Array.isArray(groups) || groups.length === 0) {
    violation('SidebarNav', 'requires-groups', 'requires `groups` with at least one group `{ items: [{ label, href | to }] }`. Render the sidebar once the navigation data is available.')
    return
  }
  groups.forEach((g, gi) => {
    if (!g || typeof g !== 'object' || !Array.isArray(g.items) || g.items.length === 0) {
      violation('SidebarNav', 'requires-items', `requires every group to have an \`items\` array with at least one item (group ${gi + 1} has none).`)
      return
    }
    checkNavItems('SidebarNav', g.items, `group ${gi + 1}`, hasAction)
  })
})

const variant = computed<SidebarNavVariant>(() => (SIDEBAR_NAV_VARIANTS.includes(props.variant as SidebarNavVariant) ? (props.variant as SidebarNavVariant) : 'default'))
const size = computed<SidebarNavSize>(() => (SIDEBAR_NAV_SIZES.includes(props.size as SidebarNavSize) ? (props.size as SidebarNavSize) : 'md'))
const LINK_SIZE: Record<SidebarNavSize, NavLinkSize> = { sm: 'sm', md: 'md', lg: 'lg' }
const CHILD_SIZE: Record<SidebarNavSize, NavLinkSize> = { sm: 'xs', md: 'sm', lg: 'md' }
const linkSize = computed(() => LINK_SIZE[size.value])
const childSize = computed(() => CHILD_SIZE[size.value])
/** Tiles only apply to an expanded rail: a collapsed rail is icons only like every other variant. */
const tile = computed(() => variant.value === 'rail' && !props.collapsed)
const tileClass = computed(() => (tile.value ? SIDEBAR_RAIL_TILE : undefined))
const labelTitle = (item: SidebarNavItem) => (props.collapsed || tile.value ? item.label : undefined)

// Inside the AppShell sidebar the list fills the aside, which draws the border. A `class` width or border wins.
const shellFit = computed(() => {
  const keeps = (probe: string) => cn(probe, props.class).split(' ').includes(probe)
  return [keeps('w-px') && 'in-data-[slot=app-shell-sidebar]:w-full', keeps('border-e-0') && 'in-data-[slot=app-shell-sidebar]:border-e-0']
})

const uid = useId()
const toggled = reactive<Record<string, boolean>>({})

const safeGroups = computed(() =>
  (Array.isArray(props.groups) ? props.groups : [])
    .filter((g) => g && Array.isArray(g.items))
    .map((g) => ({ ...g, items: g.items.filter((i) => i && typeof i.label === 'string') })),
)

const keyOf = (item: SidebarNavItem) => item.id ?? item.label
const targetOf = (item: SidebarNavItem) => item.href ?? (typeof item.to === 'string' ? item.to : undefined)

/** `/users` is a prefix of `/users/3` and `/users?page=2`, not of `/users-old`. A trailing slash (the root) stays exact. */
const isPrefix = (target: string, current: string) => current === target || (!target.endsWith('/') && current.startsWith(target) && '/?#'.includes(current.charAt(target.length)))
const allItems = (items: SidebarNavItem[]): SidebarNavItem[] => items.flatMap((i) => [i, ...allItems(i.children ?? [])])
const matched = computed(() => {
  const current = props.current
  if (props.match !== 'prefix' || current === undefined) return current
  const targets = safeGroups.value.flatMap((g) => allItems(g.items)).map(targetOf)
  return targets.filter((t): t is string => t !== undefined && isPrefix(t, current)).sort((a, b) => b.length - a.length)[0] ?? current
})
function isActive(item: SidebarNavItem): boolean | undefined {
  if (item.active !== undefined) return item.active
  const target = targetOf(item)
  return props.current !== undefined && target !== undefined ? target === matched.value : undefined
}
const isActiveFn = inject(NAV_IS_ACTIVE_KEY, undefined)
const adapter = inject(NAV_LINK_KEY, undefined)
const globals = getCurrentInstance()!.appContext.config.globalProperties
/** Without `current` or a predicate, a router link marks itself: the group follows the route it sits on. */
function onRoute(item: SidebarNavItem): boolean {
  const route = globals.$route as { path?: string } | undefined
  if (props.current !== undefined || !route?.path || (!props.linkAs && !adapterFor(adapter, item.href, item.to))) return false
  if (typeof item.to === 'object') return (globals.$router as { resolve(to: unknown): { path: string } } | undefined)?.resolve(item.to).path === route.path
  return targetOf(item)?.split(/[?#]/)[0] === route.path
}
function predicate(item: SidebarNavItem): boolean {
  const target = targetOf(item)
  try {
    if (adapter?.isActive) {
      const to = item.to ?? item.href
      return to !== undefined && !!adapter.isActive(to)
    }
    if (isActiveFn) return target !== undefined && !!isActiveFn(target)
    return onRoute(item)
  } catch {
    return false
  }
}
function hasActiveChild(item: SidebarNavItem): boolean {
  return (item.children ?? []).some((c) => (isActive(c) ?? predicate(c)) || hasActiveChild(c))
}
const configured = useConfigLabels('sidebarNav', DEFAULT_LABELS)
const text = computed(() => mergeLabels(configured.value, props.labels))

const stateKey = (gi: number, path: readonly string[]) => `${gi}:${path.join('\u0000')}`
function isOpen(gi: number, path: readonly string[], item: SidebarNavItem): boolean {
  return toggled[stateKey(gi, path)] ?? hasActiveChild(item)
}
function toggle(gi: number, path: readonly string[], item: SidebarNavItem) {
  if (props.collapsed) {
    // A collapsed rail has no room for sub-lists: ask the parent to expand it first.
    toggled[stateKey(gi, path)] = true
    emit('update:collapsed', false)
    return
  }
  toggled[stateKey(gi, path)] = !isOpen(gi, path, item)
}

provide(
  SIDEBAR_NAV_KEY,
  reactive({
    collapsed: computed(() => !!props.collapsed),
    linkAs: computed(() => props.linkAs),
    linkSize,
    childSize,
    tile,
    tileClass,
    toggleLabel: (label: string) => text.value.toggle.replace('{label}', () => label),
    listId: (gi: number, path: readonly string[]) => `${uid}-${gi}-${path.join('-').replace(/\s+/g, '-')}`,
    keyOf,
    isActive,
    isOpen,
    toggle,
    navigate: (item: SidebarNavItem, event: MouseEvent) => emit('navigate', item, event),
  }),
)
</script>

<template>
  <nav
    data-slot="sidebar-nav"
    :aria-label="builtIn.label"
    :data-collapsed="collapsed ? '' : undefined"
    :data-variant="variant"
    :data-size="size"
    :class="cn(sidebarNavVariants({ variant, collapsed: !!collapsed }), shellFit, props.class)"
  >
    <div v-if="$slots.header" data-slot="sidebar-nav-header"><slot name="header" :collapsed="!!collapsed" /></div>

    <div
      v-for="(group, gi) in safeGroups"
      :key="group.id ?? group.label ?? gi"
      data-slot="sidebar-nav-group"
      role="group"
      :aria-label="group.label"
      :class="cn('flex flex-col gap-1', collapsed && gi > 0 && 'border-t border-sidebar-border pt-3')"
    >
      <p v-if="group.label && !collapsed" data-slot="sidebar-nav-group-label" :class="cn(sidebarNavGroupLabelVariants({ variant }))">
        {{ group.label }}
      </p>
      <ul class="flex flex-col gap-0.5">
        <SidebarNavEntry v-for="item in group.items" :key="keyOf(item)" :item="item" :group="gi" :path="[keyOf(item)]" />
      </ul>
    </div>

    <div v-if="$slots.footer" data-slot="sidebar-nav-footer" class="mt-auto"><slot name="footer" :collapsed="!!collapsed" /></div>
  </nav>
</template>
