<script setup lang="ts">
import { computed, type HTMLAttributes } from 'vue'
import {
  DropdownMenuCheckboxItem as RekaItem,
  DropdownMenuItemIndicator as RekaIndicator,
  useForwardPropsEmits,
  type DropdownMenuCheckboxItemEmits,
  type DropdownMenuCheckboxItemProps as RekaDropdownMenuCheckboxItemProps,
} from 'reka-ui'
import { faCheck } from '../../../lib/icons'
import { cn } from '../../../lib/cn'
import Icon from '../../primitives/Icon/Icon.vue'
import { useMenuLook } from '../menuContext'
import { menuIndicatorItemClass, menuIndicatorSlotClass } from '../menuStyles'

export type DropdownMenuCheckboxItemProps = RekaDropdownMenuCheckboxItemProps & { class?: HTMLAttributes['class'] }

const props = defineProps<DropdownMenuCheckboxItemProps>()
const emits = defineEmits<DropdownMenuCheckboxItemEmits>()

const delegated = computed(() => {
  const { class: _c, ...rest } = props
  return rest
})
const forwarded = useForwardPropsEmits(delegated, emits)

const look = useMenuLook()
</script>

<template>
  <RekaItem data-slot="dropdown-menu-checkbox-item" v-bind="forwarded" :class="cn(menuIndicatorItemClass(look), props.class)">
    <span :class="cn(menuIndicatorSlotClass(look))">
      <RekaIndicator data-slot="dropdown-menu-item-indicator"><Icon :icon="faCheck" size="sm" /></RekaIndicator>
    </span>
    <slot />
  </RekaItem>
</template>
