<script setup lang="ts">
import { ContextMenuRadioGroup as RekaGroup, useForwardPropsEmits, type ContextMenuRadioGroupEmits, type ContextMenuRadioGroupProps as RekaContextMenuRadioGroupProps } from 'reka-ui'

export type ContextMenuRadioGroupProps = RekaContextMenuRadioGroupProps

const props = defineProps<ContextMenuRadioGroupProps>()
const emits = defineEmits<ContextMenuRadioGroupEmits>()
const forwarded = useForwardPropsEmits(props, emits)
</script>

<template>
  <RekaGroup data-slot="context-menu-radio-group" v-bind="forwarded">
    <slot />
  </RekaGroup>
</template>
