<script setup lang="ts">
import { computed, nextTick, onMounted, useAttrs } from 'vue'
import { Primitive, type PrimitiveProps } from 'reka-ui'
import { cn } from '../../../lib/cn'
import { requireOneOf } from '../../../lib/contract'
import type { BaseProps } from '../../../lib/types'
import { BUTTON_GROUP_ORIENTATIONS, buttonGroupVariants, type ButtonGroupOrientation } from './variants'

export interface ButtonGroupProps extends BaseProps {
  /** `horizontal` (default) joins the children in a row, `vertical` in a column. Unknown values fall back to `horizontal`. */
  orientation?: ButtonGroupOrientation
  as?: PrimitiveProps['as']
  asChild?: boolean
}

const props = withDefaults(defineProps<ButtonGroupProps>(), { orientation: 'horizontal', as: 'div' })

const orientation = computed<ButtonGroupOrientation>(() => (BUTTON_GROUP_ORIENTATIONS.includes(props.orientation) ? props.orientation : 'horizontal'))
const classes = computed(() => cn(buttonGroupVariants({ orientation: orientation.value }), props.class))

const attrs = useAttrs()
onMounted(async () => {
  await nextTick()
  requireOneOf(
    'ButtonGroup',
    { 'aria-label': attrs['aria-label'], 'aria-labelledby': attrs['aria-labelledby'] },
    'Say what the joined buttons act on, e.g. aria-label="Save options".',
  )
})
</script>

<template>
  <Primitive data-slot="button-group" :as="as" :as-child="asChild" role="group" :data-orientation="orientation" :class="classes">
    <slot />
  </Primitive>
</template>
