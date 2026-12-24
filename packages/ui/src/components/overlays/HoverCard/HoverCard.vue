<script setup lang="ts">
import { HoverCardRoot, useForwardPropsEmits, type HoverCardRootEmits, type HoverCardRootProps } from 'reka-ui'

export type HoverCardProps = HoverCardRootProps

const props = defineProps<HoverCardProps>()
const emits = defineEmits<HoverCardRootEmits>()
const forwarded = useForwardPropsEmits(props, emits)
</script>

<template>
  <HoverCardRoot data-slot="hover-card" v-bind="forwarded">
    <slot />
  </HoverCardRoot>
</template>
