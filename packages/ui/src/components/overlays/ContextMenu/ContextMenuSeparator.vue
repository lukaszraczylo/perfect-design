<script setup lang="ts">
import { computed, type HTMLAttributes } from 'vue'
import { ContextMenuSeparator as RekaSeparator, useForwardProps, type ContextMenuSeparatorProps as RekaContextMenuSeparatorProps } from 'reka-ui'
import { cn } from '../../../lib/cn'
import { useMenuLook } from '../menuContext'
import { menuSeparatorClass } from '../menuStyles'

export type ContextMenuSeparatorProps = RekaContextMenuSeparatorProps & { class?: HTMLAttributes['class'] }

const props = defineProps<ContextMenuSeparatorProps>()
const delegated = computed(() => {
  const { class: _c, ...rest } = props
  return rest
})
const forwarded = useForwardProps(delegated)
const look = useMenuLook()
</script>

<template>
  <RekaSeparator data-slot="context-menu-separator" v-bind="forwarded" :class="cn(menuSeparatorClass(look), props.class)" />
</template>
