<script setup lang="ts">
import { DropdownMenuSub as RekaSub, useForwardPropsEmits, type DropdownMenuSubEmits, type DropdownMenuSubProps as RekaDropdownMenuSubProps } from 'reka-ui'

export type DropdownMenuSubProps = RekaDropdownMenuSubProps

const props = defineProps<DropdownMenuSubProps>()
const emits = defineEmits<DropdownMenuSubEmits>()
const forwarded = useForwardPropsEmits(props, emits)
</script>

<template>
  <RekaSub data-slot="dropdown-menu-sub" v-bind="forwarded">
    <slot />
  </RekaSub>
</template>
