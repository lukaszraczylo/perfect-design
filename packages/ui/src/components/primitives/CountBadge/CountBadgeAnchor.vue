<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, onUpdated, ref, useId, watch } from 'vue'
import { Primitive, type PrimitiveProps } from 'reka-ui'
import { cn } from '../../../lib/cn'
import type { BaseProps } from '../../../lib/types'
import { COUNT_BADGE_PLACEMENTS, countBadgePlacementClasses, type CountBadgePlacement } from './variants'

export interface CountBadgeAnchorProps extends BaseProps {
  /** Corner of the anchored element the badge sits on: `top-end` (default), `top-start`, `bottom-end` or `bottom-start`. Start and end flip in right-to-left text. */
  placement?: CountBadgePlacement
  as?: PrimitiveProps['as']
  /** Tie the badge to the anchored control with `aria-describedby`, so a screen reader reads the count with the control. Off by default. */
  describe?: boolean
}

const props = withDefaults(defineProps<CountBadgeAnchorProps>(), { placement: 'top-end', as: 'span' })

const placement = computed<CountBadgePlacement>(() => (COUNT_BADGE_PLACEMENTS.includes(props.placement) ? props.placement : 'top-end'))
const classes = computed(() => cn('relative inline-flex w-fit shrink-0 align-middle', props.class))
const badgeId = useId()
const root = ref<{ $el?: unknown } | null>(null)
let described: Element | null = null

function setDescribed(el: Element, on: boolean) {
  const ids = (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id && id !== badgeId)
  if (on) ids.push(badgeId)
  if (ids.length) el.setAttribute('aria-describedby', ids.join(' '))
  else el.removeAttribute('aria-describedby')
}
/** The first control in the default slot, else its first element. */
function anchored(): Element | null {
  const host = root.value?.$el
  if (!(host instanceof Element)) return null
  const own = [...host.children].filter((c) => c.getAttribute('data-slot') !== 'count-badge-anchor-badge')
  const control = 'a[href],button,input,select,textarea,[tabindex]'
  for (const child of own) {
    const found = child.matches(control) ? child : child.querySelector(control)
    if (found) return found
  }
  return own[0] ?? null
}
function sync() {
  const next = props.describe ? anchored() : null
  if (described && described !== next) setDescribed(described, false)
  if (next) setDescribed(next, true)
  described = next
}
onMounted(sync)
onUpdated(sync)
watch(() => props.describe, sync, { flush: 'post' })
onBeforeUnmount(() => described && setDescribed(described, false))
const badgeClasses = computed(() => cn('pointer-events-none absolute z-10 flex *:ring-2 *:ring-background', countBadgePlacementClasses(placement.value)))
</script>

<template>
  <Primitive ref="root" data-slot="count-badge-anchor" :as="as" :class="classes" :data-placement="placement">
    <slot />
    <span v-if="$slots.badge" :id="describe ? badgeId : undefined" data-slot="count-badge-anchor-badge" :class="badgeClasses">
      <slot name="badge" />
    </span>
  </Primitive>
</template>
