<script setup lang="ts" generic="V extends string | number = string">
import { SelectRoot } from 'reka-ui'
import { computed, nextTick, provide, ref, shallowRef, watch } from 'vue'
import { RequiredPartsProbe, useRequiredParts } from '../../../lib/contract'
import { useFieldControl } from '../Field/useFieldContext'
import { useFormReset, useResetModel, type ResetTarget } from '../Field/useFormReset'
import { useRequiredProxy } from '../CheckboxCard/useRequiredProxy'
import { SELECT_TRIGGER_KEY } from './context'
import { useInheritedDirection } from '../../../lib/use-direction'
import type { EmptyValue } from '../Combobox/options'

export interface SelectProps<V extends string | number = string> {
  /** Selected value. Omit for uncontrolled use. Item values are non-empty strings or numbers. */
  modelValue?: V | null
  /** Initial value when uncontrolled. */
  defaultValue?: V
  /** Controlled open state (`v-model:open`). */
  open?: boolean
  /** Initial open state when uncontrolled. */
  defaultOpen?: boolean
  disabled?: boolean
  required?: boolean
  /** Form field name (renders a hidden native select for form submission). */
  name?: string
  /** Reading direction. Defaults to the `ConfigProvider`, then the page. */
  dir?: 'ltr' | 'rtl'
}

const props = withDefaults(defineProps<SelectProps<V>>(), {
  modelValue: undefined,
  defaultValue: undefined,
  open: undefined,
  defaultOpen: undefined,
})
const emit = defineEmits<{
  /** A form reset that empties the selection emits `''`, or `null` for numbers. */
  'update:modelValue': [value: V | EmptyValue<V>]
  'update:open': [value: boolean]
}>()
const bound = useResetModel(() => props.modelValue)

const control = useFieldControl({ required: () => props.required })
const required = computed(() => control.required.value)

const dir = useInheritedDirection(() => props.dir)
const inner = shallowRef<V | undefined>(props.defaultValue)
// reka takes `undefined` as "nothing selected", so a `null` model maps to it.
const current = computed(() => (props.modelValue === undefined ? inner.value : (props.modelValue ?? undefined)))
watch(
  () => props.modelValue,
  (v) => (inner.value = v ?? undefined),
)
const initial = props.modelValue === undefined ? props.defaultValue : (props.modelValue ?? undefined)
let numeric = typeof initial === 'number'
watch(current, (v) => (numeric ||= typeof v === 'number'))
function change(value: V | null) {
  bound.sent()
  emit('update:modelValue', (value ?? (numeric ? null : '')) as V | EmptyValue<V>)
}
function onUpdate(v: unknown) {
  const value = (typeof v === 'number' ? v : String(v)) as V
  numeric ||= typeof value === 'number'
  inner.value = value
  change(value)
}

const trigger = ref<HTMLElement | null>(null)
provide(SELECT_TRIGGER_KEY, (el) => (trigger.value = el))
async function restore(target: ResetTarget) {
  const start = target ? ((target.value ?? undefined) as V | undefined) : initial
  inner.value = start
  if ((current.value ?? '') !== (start ?? '')) change(start ?? null)
  await nextTick()
  // The form reset has put reka's hidden select on its first option, and reka writes it only when the value changes.
  const native = props.name ? trigger.value?.closest('form')?.elements.namedItem(props.name) : null
  if (native instanceof HTMLSelectElement) native.value = String(current.value ?? '')
}
useFormReset(trigger, restore, bound)
useRequiredProxy(
  () => trigger.value,
  () => required.value && (current.value === undefined || current.value === ''),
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
    :dir="dir"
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
