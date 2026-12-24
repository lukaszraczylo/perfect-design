<script setup lang="ts">
import { computed, type HTMLAttributes } from 'vue'
import {
  DropdownMenuRadioItem as RekaItem,
  DropdownMenuItemIndicator as RekaIndicator,
  useForwardPropsEmits,
  type DropdownMenuRadioItemEmits,
  type DropdownMenuRadioItemProps as RekaDropdownMenuRadioItemProps,
} from 'reka-ui'
import { faCircle } from '../../../lib/icons'
import { cn } from '../../../lib/cn'
import Icon from '../../primitives/Icon/Icon.vue'
import { useMenuLook } from '../menuContext'
import { menuIndicatorItemClass, menuIndicatorSlotClass } from '../menuStyles'

export type DropdownMenuRadioItemProps = RekaDropdownMenuRadioItemProps & { class?: HTMLAttributes['class'] }

const props = defineProps<DropdownMenuRadioItemProps>()
const emits = defineEmits<DropdownMenuRadioItemEmits>()

const delegated = computed(() => {
  const { class: _c, ...rest } = props
  return rest
})
const forwarded = useForwardPropsEmits(delegated, emits)

const look = useMenuLook()
</script>

<template>
  <RekaItem data-slot="dropdown-menu-radio-item" v-bind="forwarded" :class="cn(menuIndicatorItemClass(look), props.class)">
    <span :class="cn(menuIndicatorSlotClass(look))">
      <RekaIndicator data-slot="dropdown-menu-item-indicator"><Icon :icon="faCircle" class="size-2 fill-current" /></RekaIndicator>
    </span>
    <slot />
  </RekaItem>
</template>
