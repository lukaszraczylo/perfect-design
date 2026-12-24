<script setup lang="ts">
import { computed } from 'vue'
import { PopoverRoot, useForwardPropsEmits, type PopoverRootEmits, type PopoverRootProps } from 'reka-ui'

import { provideOverlayDirection } from '../directionContext'

export type PopoverProps = PopoverRootProps & {
  /** Reading direction of the content. Unset follows the ConfigProvider, then the page. */
  dir?: 'ltr' | 'rtl'
}

const props = defineProps<PopoverProps>()
const emits = defineEmits<PopoverRootEmits>()
const delegated = computed(() => {
  const { dir: _d, ...rest } = props
  return rest
})
const forwarded = useForwardPropsEmits(delegated, emits)
provideOverlayDirection(() => props.dir)
</script>

<template>
  <PopoverRoot v-bind="forwarded">
    <slot />
  </PopoverRoot>
</template>
