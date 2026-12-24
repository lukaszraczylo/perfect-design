<script setup lang="ts" generic="T extends object">
import { nextTick, onMounted, provide, ref, type HTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'
import { violation } from '../../../lib/contract'
import { FORM_CONTEXT_KEY } from './context'
import { focusField } from './focusField'
import type { UseFormReturn } from './useForm'

export interface FormProps<T extends object = any> {
  /** The result of `useForm`. */
  form: UseFormReturn<T>
  /** The `@submit` listener. It gets a copy of valid values and replaces the `onSubmit` option of `useForm`. */
  onSubmit?: (values: T) => unknown
  class?: HTMLAttributes['class']
}

const props = defineProps<FormProps<T>>()
const emit = defineEmits<{
  /** A native reset of the form. Call `preventDefault` to keep the values. */
  reset: [event: Event]
}>()
defineSlots<{ default?: (props: { form: UseFormReturn<T>; submitting: boolean }) => unknown }>()

// `method="post"` below keeps a submit before hydration from putting the values in the URL.
const root = ref<HTMLFormElement | null>(null)
const summaries: (() => HTMLElement | null)[] = []
provide(FORM_CONTEXT_KEY, {
  form: () => props.form,
  registerSummary(element) {
    summaries.push(element)
    return () => {
      const at = summaries.indexOf(element)
      if (at >= 0) summaries.splice(at, 1)
    }
  },
})

onMounted(() => {
  if (!props.form) violation('Form', 'requires-form', 'requires the `form` prop. Pass the result of `useForm()`.')
  else if (!props.onSubmit && !props.form.hasSubmitHandler) {
    violation('Form', 'requires-submit-handler', 'requires a submit handler, because it would submit nowhere. Add `@submit="..."` or the `onSubmit` option of `useForm`.')
  }
})

async function focusFailure() {
  if (!Object.keys(props.form.errors).length) return
  await nextTick()
  const summary = summaries.map((element) => element()).find(Boolean)
  if (summary) return summary.focus()
  const invalid = root.value?.querySelector('[data-slot="field"][data-invalid] > [data-slot="field-control"],[aria-invalid="true"]')
  if (invalid) focusField(invalid)
}

async function submit() {
  if (!props.form || props.form.submitting) return
  try {
    await props.form.submit(props.onSubmit)
  } finally {
    await focusFailure()
  }
}

function reset(event: Event) {
  emit('reset', event)
  if (event.defaultPrevented || !props.form) return
  props.form.reset()
  // Controls restore their own last loaded value one task later, so put the values back after that.
  setTimeout(async () => {
    await nextTick()
    props.form.reset()
  })
}
</script>

<template>
  <form
    ref="root"
    data-slot="form"
    method="post"
    novalidate
    :aria-busy="form?.submitting ? 'true' : undefined"
    :data-submitting="form?.submitting ? '' : undefined"
    :class="cn('grid min-w-0 gap-4', props.class)"
    @submit.prevent="submit"
    @reset="reset"
  >
    <slot :form="props.form" :submitting="!!form?.submitting" />
  </form>
</template>
