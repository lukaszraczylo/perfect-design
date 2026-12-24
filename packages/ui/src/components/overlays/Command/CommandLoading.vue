<script setup lang="ts">
import { onBeforeUnmount, useId, type HTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import Spinner from '../../primitives/Spinner/Spinner.vue'
import { useCommand, useCommandSize } from './commandContext'
import { commandEmptyVariants } from './variants'

export interface CommandLoadingProps {
  class?: HTMLAttributes['class']
}

const props = defineProps<CommandLoadingProps>()
const command = useCommand()
const size = useCommandSize()
const configured = useConfigLabels('command', { loading: 'Loading results…' })
const id = useId()
command?.loading.add(id)
onBeforeUnmount(() => command?.loading.delete(id))
</script>

<template>
  <!-- Inside a Command the status region announces it; a listbox may only expose options. -->
  <div
    data-slot="command-loading"
    :role="command ? 'presentation' : 'status'"
    :aria-hidden="command ? 'true' : undefined"
    :class="cn(commandEmptyVariants({ size }), 'flex items-center justify-center gap-2', props.class)"
  >
    <Spinner size="sm" decorative />
    <slot>{{ command?.text.value.loading ?? configured.loading }}</slot>
  </div>
</template>
