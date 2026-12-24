<script setup lang="ts">
import { computed, inject } from 'vue'
import { faChevronDown } from '../../../lib/icons'
import { cn } from '../../../lib/cn'
import { focusRing } from '../../../lib/styles'
import Icon from '../../primitives/Icon/Icon.vue'
import NavLink from '../NavLink/NavLink.vue'
import { navLinkVariants } from '../NavLink/variants'
import { hasTarget, isActionItem } from '../contract'
import { SIDEBAR_NAV_KEY } from './context'
import type { SidebarNavItem } from './SidebarNav.vue'

const props = defineProps<{ item: SidebarNavItem; group: number; path: string[] }>()
const nav = inject(SIDEBAR_NAV_KEY)!

const nested = computed(() => props.path.length > 1)
const children = computed(() => (Array.isArray(props.item.children) ? props.item.children : []))
const linked = computed(() => hasTarget(props.item))
const open = computed(() => nav.isOpen(props.group, props.path, props.item))
const listId = computed(() => nav.listId(props.group, props.path))
const size = computed(() => (nested.value ? nav.childSize : nav.linkSize))
const title = computed(() => (nested.value ? (nav.tile ? props.item.label : undefined) : nav.collapsed || nav.tile ? props.item.label : undefined))
const chevron = computed(() => cn('motion-safe:transition-transform', open.value && 'rotate-180'))

function follow(event: MouseEvent) {
  nav.navigate(props.item, event)
  if (children.value.length && nav.collapsed) nav.toggle(props.group, props.path, props.item)
}
</script>

<template>
  <li data-slot="sidebar-nav-item">
    <NavLink
      v-if="!children.length"
      variant="sidebar"
      :as="isActionItem(item) ? 'button' : nav.linkAs"
      :type="isActionItem(item) ? 'button' : undefined"
      :href="item.href"
      :to="item.to"
      :active="nav.isActive(item)"
      :disabled="item.disabled"
      :icon="item.icon"
      :badge="item.badge"
      :collapsed="!nested && nav.collapsed"
      :size="size"
      :class="nav.tileClass"
      :title="title"
      @click="follow"
    >{{ item.label }}</NavLink>
    <template v-else>
      <div v-if="linked" :class="cn('flex items-center gap-0.5', nav.tile && 'flex-col')">
        <NavLink
          variant="sidebar"
          :as="nav.linkAs"
          :href="item.href"
          :to="item.to"
          :active="nav.isActive(item)"
          :disabled="item.disabled"
          :icon="item.icon"
          :badge="item.badge"
          :collapsed="nav.collapsed"
          :size="size"
          :class="cn('min-w-0 flex-1', nav.tileClass)"
          :title="title"
          @click="follow"
        >{{ item.label }}</NavLink>
        <button
          v-if="!nav.collapsed"
          type="button"
          data-slot="sidebar-nav-toggle"
          :class="cn('inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground disabled:pointer-events-none disabled:opacity-50 pointer-coarse:size-10', focusRing)"
          :aria-label="nav.toggleLabel(item.label)"
          :aria-expanded="open"
          :aria-controls="listId"
          :disabled="item.disabled"
          @click="nav.toggle(group, path, item)"
        >
          <Icon :icon="faChevronDown" size="sm" :class="chevron" />
        </button>
      </div>
      <button
        v-else
        type="button"
        data-slot="sidebar-nav-parent"
        :class="cn(navLinkVariants({ variant: 'sidebar', size }), 'cursor-pointer', nav.tileClass)"
        :aria-expanded="nav.collapsed ? undefined : open"
        :aria-controls="nav.collapsed ? undefined : listId"
        :disabled="item.disabled"
        :title="title"
        @click="nav.toggle(group, path, item)"
      >
        <span v-if="item.icon" class="inline-flex shrink-0"><Icon :icon="item.icon" /></span>
        <span :class="nav.collapsed ? 'sr-only' : nav.tile ? 'min-w-0 max-w-full truncate' : 'min-w-0 flex-1 truncate text-start'">{{ item.label }}</span>
        <Icon v-if="!nav.collapsed" :icon="faChevronDown" size="sm" :class="cn(chevron, !nav.tile && 'ms-auto')" />
      </button>
      <ul v-if="!nav.collapsed && open" :id="listId" data-slot="sidebar-nav-children" :class="cn('mt-0.5 flex flex-col gap-0.5', nav.tile ? 'border-t border-sidebar-border pt-0.5' : 'ms-4 border-s border-sidebar-border ps-2')">
        <SidebarNavEntry v-for="child in children" :key="nav.keyOf(child)" :item="child" :group="group" :path="[...path, nav.keyOf(child)]" />
      </ul>
    </template>
  </li>
</template>
