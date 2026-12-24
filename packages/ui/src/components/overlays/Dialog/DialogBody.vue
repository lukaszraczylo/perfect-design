<script setup lang="ts">
import { computed, useTemplateRef, type HTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'
import { focusRing } from '../../../lib/styles'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import { useOverflow } from './useOverflow'

export type DialogBodyLabels = { label: string }

export interface DialogBodyProps {
  class?: HTMLAttributes['class']
  /** `label` names the region while it scrolls. Also read from a ConfigProvider as `dialogBody.label`. */
  labels?: Partial<DialogBodyLabels>
}

const props = defineProps<DialogBodyProps>()
const configured = useConfigLabels('dialogBody', { label: 'Dialog content' })
const name = computed(() => props.labels?.label?.trim() || configured.value.label)
const root = useTemplateRef<HTMLElement>('root')
const scrollable = useOverflow(root)
</script>

<template>
  <div
    ref="root"
    data-slot="dialog-body"
    :tabindex="scrollable ? 0 : undefined"
    :role="scrollable ? 'region' : undefined"
    :aria-label="scrollable ? name : undefined"
    :class="cn('-mx-1 -my-1 min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-md px-1 py-1', focusRing, 'focus-visible:ring-inset', props.class)"
  >
    <slot />
  </div>
</template>
