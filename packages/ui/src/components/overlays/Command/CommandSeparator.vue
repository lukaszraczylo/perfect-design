<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'
import { menuSeparator } from '../menuStyles'
import { useCommand } from './commandContext'

export type CommandSeparatorProps = { class?: HTMLAttributes['class'] }

const props = defineProps<CommandSeparatorProps>()
const command = useCommand()
</script>

<template>
  <div
    v-if="!command || !command.shouldFilter.value || !command.search.value"
    data-slot="command-separator"
    role="presentation"
    aria-hidden="true"
    :class="cn(menuSeparator, props.class)"
  />
</template>
