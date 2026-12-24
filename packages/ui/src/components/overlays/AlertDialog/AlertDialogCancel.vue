<script setup lang="ts">
import { computed, inject, ref, type HTMLAttributes } from 'vue'
import { AlertDialogCancel as RekaCancel, useForwardProps, type AlertDialogCancelProps as RekaAlertDialogCancelProps } from 'reka-ui'
import { cn } from '../../../lib/cn'
import { buttonVariants, type ButtonSize, type ButtonVariant } from '../../primitives/Button'
import { ALERT_DIALOG_PENDING_KEY } from './context'

export type AlertDialogCancelProps = RekaAlertDialogCancelProps & { class?: HTMLAttributes['class']; variant?: ButtonVariant; size?: ButtonSize }

const props = withDefaults(
  defineProps<AlertDialogCancelProps>(),
  { variant: 'outline', size: 'md' },
)
const delegated = computed(() => {
  const { class: _c, variant: _v, size: _s, ...rest } = props
  return rest
})
const forwarded = useForwardProps(delegated)
const pending = inject(ALERT_DIALOG_PENDING_KEY, ref(false))
</script>

<template>
  <RekaCancel data-slot="alert-dialog-cancel" v-bind="{ ...forwarded, ...(pending ? { disabled: true } : {}) }" :class="cn(buttonVariants({ variant, size }), props.class)">
    <slot />
  </RekaCancel>
</template>
