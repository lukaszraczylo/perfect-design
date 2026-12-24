<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'

export type AlertDialogFooterProps = { class?: HTMLAttributes['class'] }

const props = defineProps<AlertDialogFooterProps>()
</script>

<template>
  <div data-slot="alert-dialog-footer" :class="cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', props.class)">
    <slot />
  </div>
</template>
