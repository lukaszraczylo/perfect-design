<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'

export type SheetHeaderProps = { class?: HTMLAttributes['class'] }

const props = defineProps<SheetHeaderProps>()
</script>

<template>
  <div data-slot="sheet-header" :class="cn('flex flex-col gap-1.5', props.class)">
    <slot />
  </div>
</template>
