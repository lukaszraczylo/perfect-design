<script setup lang="ts">
import { computed } from 'vue'
import { HoverCardRoot, useForwardPropsEmits, type HoverCardRootEmits, type HoverCardRootProps } from 'reka-ui'

import { provideOverlayDirection } from '../directionContext'

export type HoverCardProps = HoverCardRootProps & {
  /** Reading direction of the content. Unset follows the ConfigProvider, then the page. */
  dir?: 'ltr' | 'rtl'
}

const props = defineProps<HoverCardProps>()
const emits = defineEmits<HoverCardRootEmits>()
const delegated = computed(() => {
  const { dir: _d, ...rest } = props
  return rest
})
const forwarded = useForwardPropsEmits(delegated, emits)
provideOverlayDirection(() => props.dir)
</script>

<template>
  <HoverCardRoot data-slot="hover-card" v-bind="forwarded">
    <slot />
  </HoverCardRoot>
</template>
