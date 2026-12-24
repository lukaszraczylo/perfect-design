<script setup lang="ts">
import { SelectRoot } from 'reka-ui'
import { computed, nextTick, provide, ref, watch } from 'vue'
import { RequiredPartsProbe, useRequiredParts } from '../../../lib/contract'
import { useFieldControl } from '../Field/useFieldContext'
import { useFormReset, useResetModel, type ResetTarget } from '../Field/useFormReset'
import { useRequiredProxy } from '../CheckboxCard/useRequiredProxy'
import { SELECT_TRIGGER_KEY } from './context'

export interface SelectProps {
  /** Selected value. Omit for uncontrolled use. Item values must be non-empty strings. */
  modelValue?: string | null
  /** Initial value when uncontrolled. */
  defaultValue?: string
  /** Controlled open state (`v-model:open`). */
  open?: boolean
  /** Initial open state when uncontrolled. */
  defaultOpen?: boolean
  disabled?: boolean
  required?: boolean
  /** Form field name (renders a hidden native select for form submission). */
  name?: string
}

const props = withDefaults(defineProps<SelectProps>(), {
  modelValue: undefined,
  defaultValue: undefined,
  open: undefined,
  defaultOpen: undefined,
})
const emit = defineEmits<{ 'update:modelValue': [value: string]; 'update:open': [value: boolean] }>()
const bound = useResetModel(() => props.modelValue)

const control = useFieldControl({ required: () => props.required })
const required = computed(() => control.required.value)

const inner = ref(props.defaultValue)
// reka takes `undefined` as "nothing selected", so a `null` model maps to it.
const current = computed(() => (props.modelValue === undefined ? inner.value : (props.modelValue ?? undefined)))
watch(
  () => props.modelValue,
  (v) => (inner.value = v ?? undefined),
)
const initial = props.modelValue === undefined ? props.defaultValue : (props.modelValue ?? undefined)
function onUpdate(v: unknown) {
  inner.value = String(v)
  bound.sent()
  emit('update:modelValue', String(v))
}

const trigger = ref<HTMLElement | null>(null)
provide(SELECT_TRIGGER_KEY, (el) => (trigger.value = el))
async function restore(target: ResetTarget) {
  const start = target ? ((target.value ?? undefined) as string | undefined) : initial
  inner.value = start
  if ((current.value ?? '') !== (start ?? '')) emit('update:modelValue', start ?? '')
  await nextTick()
  // The form reset has put reka's hidden select on its first option, and reka writes it only when the value changes.
  const native = props.name ? trigger.value?.closest('form')?.elements.namedItem(props.name) : null
  if (native instanceof HTMLSelectElement) native.value = current.value ?? ''
}
useFormReset(trigger, restore, bound)
useRequiredProxy(
  () => trigger.value,
  () => required.value && !current.value,
  () => control.disabled.value,
)

useRequiredParts('Select', [
  { part: 'SelectTrigger', hint: 'Compose Select > SelectTrigger (with SelectValue) + SelectContent (with SelectItem).' },
  { part: 'SelectValue', hint: 'Put `<SelectValue placeholder="..." />` inside SelectTrigger so the chosen item is shown.' },
  { part: 'SelectContent', hint: 'Compose Select > SelectTrigger (with SelectValue) + SelectContent (with SelectItem).' },
])
</script>

<template>
  <SelectRoot
    :model-value="current"
    :open="open"
    :default-open="defaultOpen"
    :disabled="disabled"
    :required="required"
    :name="name"
    @update:model-value="onUpdate"
    @update:open="(v) => emit('update:open', v)"
  >
    <slot />
    <RequiredPartsProbe owner="Select" />
  </SelectRoot>
</template>
