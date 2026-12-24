<script setup lang="ts">
import { computed, type HTMLAttributes } from 'vue'
import { DialogTitle as RekaTitle, useForwardProps, type DialogTitleProps } from 'reka-ui'
import { cn } from '../../../lib/cn'
import { useRegisterPart } from '../../../lib/contract'

useRegisterPart('SheetContent', 'SheetTitle')
export type SheetTitleProps = DialogTitleProps & { class?: HTMLAttributes['class'] }

const props = defineProps<SheetTitleProps>()
const delegated = computed(() => {
  const { class: _c, ...rest } = props
  return rest
})
const forwarded = useForwardProps(delegated)
</script>

<template>
  <RekaTitle data-slot="sheet-title" v-bind="forwarded" :class="cn('text-lg font-semibold leading-none tracking-tight', props.class)">
    <slot />
  </RekaTitle>
</template>
