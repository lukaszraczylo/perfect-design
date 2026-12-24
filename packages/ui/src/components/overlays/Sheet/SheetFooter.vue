<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'

export type SheetFooterProps = { class?: HTMLAttributes['class'] }

const props = defineProps<SheetFooterProps>()
</script>

<template>
  <div data-slot="sheet-footer" :class="cn('mt-auto flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', props.class)">
    <slot />
  </div>
</template>
