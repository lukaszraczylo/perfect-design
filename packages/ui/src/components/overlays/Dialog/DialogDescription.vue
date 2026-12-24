<script setup lang="ts">
import { computed, type HTMLAttributes } from 'vue'
import { DialogDescription as RekaDescription, useForwardProps, type DialogDescriptionProps as RekaDialogDescriptionProps } from 'reka-ui'
import { cn } from '../../../lib/cn'

export type DialogDescriptionProps = RekaDialogDescriptionProps & { class?: HTMLAttributes['class'] }

const props = defineProps<DialogDescriptionProps>()
const delegated = computed(() => {
  const { class: _c, ...rest } = props
  return rest
})
const forwarded = useForwardProps(delegated)
</script>

<template>
  <RekaDescription data-slot="dialog-description" v-bind="forwarded" :class="cn('text-sm text-muted-foreground', props.class)">
    <slot />
  </RekaDescription>
</template>
