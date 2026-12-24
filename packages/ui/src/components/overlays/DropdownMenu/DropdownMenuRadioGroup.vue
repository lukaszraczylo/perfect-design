<script setup lang="ts">
import { DropdownMenuRadioGroup as RekaGroup, useForwardPropsEmits, type DropdownMenuRadioGroupEmits, type DropdownMenuRadioGroupProps as RekaDropdownMenuRadioGroupProps } from 'reka-ui'

export type DropdownMenuRadioGroupProps = RekaDropdownMenuRadioGroupProps

const props = defineProps<DropdownMenuRadioGroupProps>()
const emits = defineEmits<DropdownMenuRadioGroupEmits>()
const forwarded = useForwardPropsEmits(props, emits)
</script>

<template>
  <RekaGroup data-slot="dropdown-menu-radio-group" v-bind="forwarded">
    <slot />
  </RekaGroup>
</template>
