<script setup lang="ts">
import { computed, inject, nextTick, onMounted, ref } from 'vue'
import { Primitive, type PrimitiveProps } from 'reka-ui'
import { cn } from '../../../lib/cn'
import { useRequireAccessibleName, violation } from '../../../lib/contract'
import { focusRing } from '../../../lib/styles'
import { safeHref } from '../../../lib/safe-href'
import type { BaseProps } from '../../../lib/types'
import { adapterFor, NAV_LINK_KEY } from '../NavLink/context'

export interface BreadcrumbLinkProps extends BaseProps {
  href?: string
  /** Router target; forwarded as `to` when `as` is a component such as RouterLink. */
  to?: string | Record<string, unknown>
  as?: PrimitiveProps['as']
  asChild?: boolean
}

const props = withDefaults(defineProps<BreadcrumbLinkProps>(), { as: undefined })
const adapter = inject(NAV_LINK_KEY, undefined)
const element = computed(() => props.as ?? adapterFor(adapter, props.href, props.to) ?? 'a')

const linkAttrs = computed(() => {
  if (props.asChild) return {}
  if (element.value === 'a') {
    const href = safeHref(props.href ?? props.to)
    return href === undefined ? {} : { href }
  }
  if (typeof element.value !== 'string') return { to: props.to ?? safeHref(props.href) }
  return {}
})

const link = ref<{ $el?: Element } | null>(null)
onMounted(async () => {
  await nextTick()
  // A string `as` other than `a` (a button with @click) carries its own action; `as-child` leaves the target to the child.
  const needsTarget = !props.asChild && (element.value === 'a' || typeof element.value !== 'string')
  const target = element.value === 'a' ? (props.href ?? (typeof props.to === 'string' ? props.to : undefined)) : (props.to ?? props.href)
  if (needsTarget && (target === undefined || target === '')) {
    violation('BreadcrumbLink', 'requires-href', 'requires `href` or `to`. A link without a target is not focusable and goes nowhere; use BreadcrumbPage for the current page.')
  }
})
useRequireAccessibleName(
  'BreadcrumbLink',
  () => link.value?.$el,
  'Give the link visible text, or `aria-label` when it only shows an icon.',
  () => !!link.value?.$el?.matches?.('a[href],button,[role=link],[role=button]'),
)
</script>

<template>
  <Primitive
    ref="link"
    data-slot="breadcrumb-link"
    :as="element"
    :as-child="asChild"
    v-bind="linkAttrs"
    :class="cn('inline-flex items-center gap-1 rounded-sm motion-safe:transition-colors hover:text-foreground hover:underline [&_svg]:size-3.5', focusRing, props.class)"
  >
    <slot />
  </Primitive>
</template>
