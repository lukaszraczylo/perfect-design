<script setup lang="ts">
import { cloneVNode, Comment, computed, defineComponent, Fragment, inject, ref, type HTMLAttributes, type VNode } from 'vue'
import { NavigationMenuLink as RekaLink, useForwardPropsEmits, type NavigationMenuLinkEmits, type NavigationMenuLinkProps } from 'reka-ui'
import { cn } from '../../../lib/cn'
import { useRequireAccessibleName } from '../../../lib/contract'
import { NAVIGATION_MENU_SIZE_KEY } from './context'
import { navigationMenuLinkVariants, navigationMenuTriggerStyle, type NavigationMenuLinkVariant, type NavigationMenuTriggerVariant } from './variants'

/**
 * reka sets `aria-current` and `data-active` to `undefined` on an inactive link, which would erase what a router link
 * sets on itself. Drop unset values before they reach the child. A component, so `ref` still resolves to the element.
 */
const KeepChildState = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    const first = (nodes: VNode[]): VNode | undefined => {
      for (const node of nodes) {
        if (node.type === Comment) continue
        return node.type === Fragment ? first(node.children as VNode[]) : node
      }
    }
    return () => {
      const child = first(slots.default?.() ?? [])
      return child ? cloneVNode(child, Object.fromEntries(Object.entries(attrs).filter(([, v]) => v !== undefined))) : null
    }
  },
})

const props = defineProps<
  NavigationMenuLinkProps & {
    class?: HTMLAttributes['class']
    /** `content`/`card`/`plain` style rows inside a mega menu; `trigger` renders a top-level link that looks like a trigger. */
    variant?: NavigationMenuLinkVariant | 'trigger'
    /** Trigger look when `variant="trigger"`. */
    triggerVariant?: NavigationMenuTriggerVariant
  }
>()
const link = ref<{ $el?: Element } | null>(null)
useRequireAccessibleName(
  'NavigationMenuLink',
  () => link.value?.$el,
  'Give the link visible text, or `aria-label` when it only shows an icon.',
  () => !!link.value?.$el?.matches?.('a[href],button,[role=link],[role=button]'),
)
const emits = defineEmits<NavigationMenuLinkEmits>()
const delegated = computed(() => {
  const { class: _c, variant: _v, triggerVariant: _t, ...rest } = props
  return rest
})
const forwarded = useForwardPropsEmits(delegated, emits)
const size = inject(NAVIGATION_MENU_SIZE_KEY, undefined)
const classes = computed(() =>
  cn(props.variant === 'trigger' ? navigationMenuTriggerStyle({ variant: props.triggerVariant, size: size?.value }) : navigationMenuLinkVariants({ variant: props.variant }), props.class),
)
</script>

<template>
  <RekaLink v-if="!asChild && typeof (as ?? 'a') === 'string'" ref="link" data-slot="navigation-menu-link" v-bind="forwarded" :class="classes">
    <slot />
  </RekaLink>
  <RekaLink v-else ref="link" data-slot="navigation-menu-link" v-bind="forwarded" as="template" as-child :class="classes">
    <KeepChildState>
      <slot v-if="asChild" />
      <component :is="as" v-else><slot /></component>
    </KeepChildState>
  </RekaLink>
</template>
