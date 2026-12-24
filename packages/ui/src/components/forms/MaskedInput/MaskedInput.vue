<script setup lang="ts">
import { computed, onMounted, ref, useAttrs, useId, watch, type HTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'
import { useRequireAccessibleName, violation } from '../../../lib/contract'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import FieldStatusIcon from '../Field/FieldStatusIcon.vue'
import { FIELD_STATUS_PAD, normalizeFieldSize, normalizeShape, normalizeStatus, normalizeVariant, type FieldShape, type FieldSize, type FieldStatus, type FieldVariant } from '../Field/field-variants'
import { useRejectableModel } from '../Field/useControlledValue'
import { useFieldControl } from '../Field/useFieldContext'
import { useFormReset, useResetModel } from '../Field/useFormReset'
import { useNativeValidation } from '../Field/useNativeValidation'
import { inputVariants } from '../Input/variants'
import { applyMask, caretAfter, parseMask, readMask } from './mask'

export interface MaskedInputLabels {
  incomplete: string
}

const DEFAULT_LABELS: MaskedInputLabels = { incomplete: 'Enter the whole value' }

export interface MaskedInputProps {
  /** Pattern: `#` digit, `A` letter, `*` letter or digit, `\` before a literal; any other character is shown as it is. */
  mask: string
  /** The raw value: the typed characters without the literals. */
  modelValue?: string | null
  /** Initial raw value when uncontrolled. */
  defaultValue?: string
  /** Form field name. */
  name?: string
  /** What the form posts under `name`: the raw value (default) or the shown one. */
  submit?: 'raw' | 'masked'
  disabled?: boolean
  readonly?: boolean
  required?: boolean
  /** Marks the field invalid (aria-invalid) and applies destructive styling. */
  invalid?: boolean
  variant?: FieldVariant
  size?: FieldSize
  shape?: FieldShape
  /** Status colour plus an icon. `error` also sets `aria-invalid`. */
  status?: FieldStatus
  /** Text of the visually hidden status message. */
  statusLabel?: string
  labels?: Partial<MaskedInputLabels>
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<MaskedInputProps>(), { modelValue: undefined, submit: 'raw', variant: 'outline', size: 'md', shape: 'rounded', status: 'default' })
const emit = defineEmits<{
  'update:modelValue': [value: string]
  /** The shown value, with its literals. */
  'update:masked': [value: string]
  /** Every slot is filled. */
  complete: [value: string]
}>()
const bound = useResetModel(() => props.modelValue)

const status = computed(() => normalizeStatus(props.status))
const control = useFieldControl({ invalid: () => props.invalid || status.value === 'error', disabled: () => props.disabled, required: () => props.required })

const tokens = computed(() => parseMask(props.mask))
const clean = (value: string | null | undefined) => applyMask(value ?? '', tokens.value).raw
const initial = clean(props.modelValue === undefined ? props.defaultValue : props.modelValue)
const raw = ref(initial)
watch(
  () => [props.modelValue, tokens.value] as const,
  ([value]) => (raw.value = clean(value === undefined ? raw.value : value)),
)
const current = computed(() => applyMask(raw.value, tokens.value))
const settle = useRejectableModel(() => (props.modelValue === undefined ? undefined : clean(props.modelValue)), raw, '')

const el = ref<HTMLInputElement | null>(null)
useNativeValidation(el)
useRequireAccessibleName('MaskedInput', () => el.value, 'Wrap it in `Field` with a `label`, wrap it in a `<label>`, or set `aria-label` / `aria-labelledby`.')
onMounted(async () => {
  if (!tokens.value.some((t) => t.test)) violation('MaskedInput', 'requires-mask', 'requires a `mask` with at least one slot (`#`, `A` or `*`).')
})

const configured = useConfigLabels('maskedInput', DEFAULT_LABELS)
const incomplete = computed(() => props.labels?.incomplete || configured.value.incomplete)
function checkValidity() {
  el.value?.setCustomValidity(raw.value && !current.value.complete ? incomplete.value : '')
}
onMounted(checkValidity)
watch([current, incomplete], checkValidity, { flush: 'post' })

/** Writes the shown value and the caret; the DOM may hold text the mask refused. */
function show(caret?: number) {
  const node = el.value
  if (!node) return
  node.value = current.value.shown
  if (caret !== undefined && document.activeElement === node) node.setSelectionRange(caret, caret)
}
watch(current, ({ shown }) => el.value && el.value.value !== shown && show(), { flush: 'post' })

function change(next: string) {
  if (next === raw.value) return
  raw.value = next
  checkValidity()
  bound.sent()
  emit('update:modelValue', next)
  emit('update:masked', current.value.shown)
  if (current.value.complete) emit('complete', next)
  settle()
}

function onInput(event: Event) {
  const { isComposing, inputType } = event as InputEvent
  if (isComposing) return
  const node = event.target as HTMLInputElement
  const at = node.selectionStart ?? node.value.length
  let before = readMask(node.value.slice(0, at), tokens.value).length
  let next = Array.from(readMask(node.value, tokens.value))
  // Deleting only a literal changes no raw character: delete the one beside it instead.
  if (next.join('') === raw.value) {
    if (inputType === 'deleteContentBackward' && before > 0) next.splice(--before, 1)
    else if (inputType === 'deleteContentForward') next.splice(before, 1)
  }
  next = Array.from(applyMask(next.join(''), tokens.value).raw)
  change(next.join(''))
  show(caretAfter(current.value.shown, tokens.value, before))
}

useFormReset(
  el,
  (target) => {
    change(target ? clean(target.value as string) : initial)
    show()
  },
  bound,
)

const attrs = useAttrs()
const statusId = `masked-input-${useId()}-status`
const describedBy = computed(
  () =>
    [(attrs['aria-describedby'] as string | undefined) ?? control.describedBy.value, status.value === 'success' || status.value === 'warning' ? statusId : undefined]
      .filter(Boolean)
      .join(' ') || undefined,
)
const numeric = computed(() => tokens.value.every((t) => !t.test || t.test.source === '\\p{Nd}'))
const classes = computed(() =>
  cn(
    inputVariants({ size: normalizeFieldSize(props.size), variant: normalizeVariant(props.variant), shape: normalizeShape(props.shape), status: status.value }),
    status.value !== 'default' && FIELD_STATUS_PAD,
    props.class,
  ),
)

defineExpose({ el })
</script>

<template>
  <span data-slot="masked-input-wrapper" class="relative block w-full">
    <input
      ref="el"
      data-slot="masked-input"
      type="text"
      :inputmode="numeric ? 'numeric' : undefined"
      autocomplete="off"
      v-bind="$attrs"
      :id="($attrs.id as string | undefined) ?? control.id.value"
      :value="current.shown"
      :disabled="control.disabled.value"
      :readonly="readonly"
      :required="control.required.value || undefined"
      :aria-invalid="control.ariaInvalid.value ?? ($attrs['aria-invalid'] as 'true' | undefined)"
      :aria-describedby="describedBy"
      :class="classes"
      @input="onInput"
      @compositionend="onInput"
    />
    <FieldStatusIcon :status="status" :id="statusId" :label="statusLabel" />
    <input v-if="name" data-slot="masked-input-value" type="hidden" :name="name" :value="submit === 'masked' ? current.shown : raw" :disabled="control.disabled.value || undefined" />
  </span>
</template>
