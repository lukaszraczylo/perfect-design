<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { TabsList as RekaList, type TabsListProps } from 'reka-ui'
import { cn } from '../../../lib/cn'
import { useRequireAccessibleName } from '../../../lib/contract'
import type { BaseProps } from '../../../lib/types'
import { TABS_OPTIONS_KEY } from './context'
import { tabsListVariants } from './variants'

const props = defineProps<TabsListProps & BaseProps>()
const list = ref<{ $el?: Element } | null>(null)
useRequireAccessibleName('TabsList', () => list.value?.$el, 'Add `aria-label` (or `aria-labelledby`) to TabsList, for example `<TabsList aria-label="Account settings">`.')
// Scrolls the list only: `scrollIntoView` would also scroll the page.
function revealSelected() {
  const el = list.value?.$el
  if (!(el instanceof HTMLElement)) return
  const tab = el.querySelector<HTMLElement>('[role="tab"][data-state="active"]')
  if (!tab) return
  const outer = el.getBoundingClientRect()
  const inner = tab.getBoundingClientRect()
  if (inner.left < outer.left) el.scrollLeft += inner.left - outer.left
  else if (inner.right > outer.right) el.scrollLeft += Math.min(inner.right - outer.right, inner.left - outer.left)
}
let selection: MutationObserver | null = null
onMounted(async () => {
  await nextTick()
  const el = list.value?.$el
  if (!(el instanceof HTMLElement) || typeof MutationObserver === 'undefined') return
  revealSelected()
  selection = new MutationObserver(revealSelected)
  selection.observe(el, { subtree: true, attributes: true, attributeFilter: ['data-state'] })
})
onBeforeUnmount(() => selection?.disconnect())
const injected = inject(TABS_OPTIONS_KEY, undefined)
const classes = computed(() => cn(tabsListVariants({ variant: injected?.value.variant, size: injected?.value.size, fullWidth: injected?.value.fullWidth }), props.class))
const delegated = computed(() => {
  const { class: _c, ...rest } = props
  return rest
})
</script>

<template>
  <RekaList ref="list" data-slot="tabs-list" v-bind="delegated" :class="classes">
    <slot />
  </RekaList>
</template>
