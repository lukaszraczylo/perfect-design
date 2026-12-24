<script setup lang="ts">
import { computed, getCurrentInstance, inject, onBeforeUnmount, ref, type HTMLAttributes } from 'vue'
import { AlertDialogAction as RekaAction, Primitive, injectDialogRootContext, useForwardProps, type AlertDialogActionProps as RekaActionProps } from 'reka-ui'
import { cn } from '../../../lib/cn'
import { buttonVariants, type ButtonSize, type ButtonVariant } from '../../primitives/Button'
import Spinner from '../../primitives/Spinner/Spinner.vue'
import { ALERT_DIALOG_PENDING_KEY, useAlertDialogTone } from './context'

export type AlertDialogActionProps = RekaActionProps & {
  class?: HTMLAttributes['class']
  variant?: ButtonVariant
  size?: ButtonSize
  /** Runs on press. The button shows a pending state; the dialog closes when it resolves and stays open when it throws or rejects. */
  action?: (event: MouseEvent) => unknown
}

const props = withDefaults(defineProps<AlertDialogActionProps>(), { variant: undefined, size: 'md', action: undefined })
const emit = defineEmits<{ error: [error: unknown] }>()
// An explicit `variant` wins; otherwise a `danger` AlertDialogContent makes the action destructive.
const tone = useAlertDialogTone()
const variantKey = computed<ButtonVariant>(() => props.variant ?? (tone === 'danger' ? 'destructive' : 'default'))
const delegated = computed(() => {
  const { class: _c, variant: _v, size: _s, action: _a, ...rest } = props
  return rest
})
const forwarded = useForwardProps(delegated)
const classes = computed(() => cn(buttonVariants({ variant: variantKey.value, size: props.size }), props.class))

const root = injectDialogRootContext()
const pending = inject(ALERT_DIALOG_PENDING_KEY, ref(false))
const instance = getCurrentInstance()
const busy = ref(false)
let alive = true
onBeforeUnmount(() => {
  alive = false
  if (busy.value) pending.value = false
})

async function run(event: MouseEvent) {
  if (busy.value || event.defaultPrevented) return
  busy.value = pending.value = true
  try {
    await props.action?.(event)
    if (alive) root.onOpenChange(false)
  } catch (error) {
    // Without an `error` listener the failure must still reach the app's error handler.
    if (!instance?.vnode.props?.onError) throw error
    emit('error', error)
  } finally {
    busy.value = false
    if (alive) pending.value = false
  }
}
</script>

<template>
  <!-- `aria-disabled`, not `disabled`: the button keeps focus while it waits. -->
  <Primitive
    v-if="action"
    data-slot="alert-dialog-action"
    :as="as ?? 'button'"
    :as-child="asChild"
    :type="!as || as === 'button' ? 'button' : undefined"
    :aria-busy="busy ? 'true' : undefined"
    :aria-disabled="busy ? 'true' : undefined"
    :data-loading="busy ? '' : undefined"
    :class="cn(classes, busy && 'cursor-progress opacity-70')"
    @click="run"
  >
    <slot v-if="asChild" />
    <template v-else>
      <Spinner v-if="busy" size="sm" decorative />
      <slot />
    </template>
  </Primitive>
  <RekaAction v-else data-slot="alert-dialog-action" v-bind="forwarded" :class="classes">
    <slot />
  </RekaAction>
</template>
