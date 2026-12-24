<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'
import { useRegisterPart } from '../../../lib/contract'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import { useCommand, useCommandSize } from './commandContext'
import { commandEmptyVariants } from './variants'

export type CommandEmptyProps = { class?: HTMLAttributes['class'] }

const props = defineProps<CommandEmptyProps>()
useRegisterPart('Command', 'CommandEmpty')
const command = useCommand()
const size = useCommandSize()
const configured = useConfigLabels('command', { noResults: 'No results found.' })
</script>

<template>
  <div
    v-if="!command || (command.visible.size === 0 && command.loading.size === 0)"
    data-slot="command-empty"
    :class="cn(commandEmptyVariants({ size }), props.class)"
  >
    <slot>{{ command?.text.value.noResults ?? configured.noResults }}</slot>
  </div>
</template>
