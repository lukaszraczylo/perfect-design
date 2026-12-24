<script setup lang="ts">
import { PopoverClose as RekaClose, type PopoverCloseProps as RekaPopoverCloseProps } from 'reka-ui'

export type PopoverCloseProps = RekaPopoverCloseProps

const props = defineProps<PopoverCloseProps>()
</script>

<template>
  <RekaClose data-slot="popover-close" v-bind="props">
    <slot />
  </RekaClose>
</template>
