<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'
import { useMenuLook } from '../menuContext'
import { menuShortcutClass } from '../menuStyles'

export type DropdownMenuShortcutProps = { class?: HTMLAttributes['class'] }

const props = defineProps<DropdownMenuShortcutProps>()
const look = useMenuLook()
</script>

<template>
  <span data-slot="dropdown-menu-shortcut" :class="cn(menuShortcutClass(look), props.class)">
    <slot />
  </span>
</template>
