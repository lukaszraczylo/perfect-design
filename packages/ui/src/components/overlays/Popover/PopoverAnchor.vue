<script setup lang="ts">
import { PopoverAnchor as RekaAnchor, type PopoverAnchorProps as RekaPopoverAnchorProps } from 'reka-ui'

export type PopoverAnchorProps = RekaPopoverAnchorProps

const props = defineProps<PopoverAnchorProps>()
</script>

<template>
  <RekaAnchor data-slot="popover-anchor" v-bind="props">
    <slot />
  </RekaAnchor>
</template>
