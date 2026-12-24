<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'
import { useMenuLook } from '../menuContext'
import { menuShortcutClass } from '../menuStyles'

export type ContextMenuShortcutProps = { class?: HTMLAttributes['class'] }

const props = defineProps<ContextMenuShortcutProps>()
const look = useMenuLook()
</script>

<template>
  <span data-slot="context-menu-shortcut" :class="cn(menuShortcutClass(look), props.class)">
    <slot />
  </span>
</template>
