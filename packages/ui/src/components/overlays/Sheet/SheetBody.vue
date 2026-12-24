<script setup lang="ts">
import { computed, useTemplateRef, type HTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'
import { focusRing } from '../../../lib/styles'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import { useOverflow } from '../Dialog/useOverflow'

export type SheetBodyLabels = { label: string }

export interface SheetBodyProps {
  class?: HTMLAttributes['class']
  /** `label` names the region while it scrolls. Also read from a ConfigProvider as `sheetBody.label`. */
  labels?: Partial<SheetBodyLabels>
}

const props = defineProps<SheetBodyProps>()
const configured = useConfigLabels('sheetBody', { label: 'Sheet content' })
const name = computed(() => props.labels?.label?.trim() || configured.value.label)
const root = useTemplateRef<HTMLElement>('root')
const scrollable = useOverflow(root)
</script>

<template>
  <div
    ref="root"
    data-slot="sheet-body"
    :tabindex="scrollable ? 0 : undefined"
    :role="scrollable ? 'region' : undefined"
    :aria-label="scrollable ? name : undefined"
    :class="cn('-mx-1 -my-1 min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-md px-1 py-1', focusRing, 'focus-visible:ring-inset', props.class)"
  >
    <slot />
  </div>
</template>
