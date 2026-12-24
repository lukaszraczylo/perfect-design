<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'

export type DialogHeaderProps = { class?: HTMLAttributes['class'] }

const props = defineProps<DialogHeaderProps>()
</script>

<template>
  <div data-slot="dialog-header" :class="cn('flex flex-col gap-1.5 text-center sm:text-left', props.class)">
    <slot />
  </div>
</template>
