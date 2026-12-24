<script setup lang="ts">
import { DropdownMenuGroup as RekaGroup, type DropdownMenuGroupProps as RekaDropdownMenuGroupProps } from 'reka-ui'

export type DropdownMenuGroupProps = RekaDropdownMenuGroupProps

const props = defineProps<DropdownMenuGroupProps>()
</script>

<template>
  <RekaGroup data-slot="dropdown-menu-group" v-bind="props">
    <slot />
  </RekaGroup>
</template>
