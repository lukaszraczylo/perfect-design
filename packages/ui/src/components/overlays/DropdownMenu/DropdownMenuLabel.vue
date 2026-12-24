<script setup lang="ts">
import { computed, type HTMLAttributes } from 'vue'
import { DropdownMenuLabel as RekaLabel, useForwardProps, type DropdownMenuLabelProps as RekaDropdownMenuLabelProps } from 'reka-ui'
import { cn } from '../../../lib/cn'
import { useMenuLook } from '../menuContext'
import { menuLabelClass } from '../menuStyles'

export type DropdownMenuLabelProps = RekaDropdownMenuLabelProps & { class?: HTMLAttributes['class']; inset?: boolean }

const props = defineProps<DropdownMenuLabelProps>()
const delegated = computed(() => {
  const { class: _c, inset: _i, ...rest } = props
  return rest
})
const forwarded = useForwardProps(delegated)

const look = useMenuLook()
</script>

<template>
  <RekaLabel
    data-slot="dropdown-menu-label"
    :data-inset="inset ? '' : undefined"
    v-bind="forwarded"
    :class="cn(menuLabelClass(look, { inset }), props.class)"
  >
    <slot />
  </RekaLabel>
</template>
