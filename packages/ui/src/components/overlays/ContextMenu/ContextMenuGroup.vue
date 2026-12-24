<script setup lang="ts">
import { ContextMenuGroup as RekaGroup, type ContextMenuGroupProps as RekaContextMenuGroupProps } from 'reka-ui'

export type ContextMenuGroupProps = RekaContextMenuGroupProps

const props = defineProps<ContextMenuGroupProps>()
</script>

<template>
  <RekaGroup data-slot="context-menu-group" v-bind="props">
    <slot />
  </RekaGroup>
</template>
