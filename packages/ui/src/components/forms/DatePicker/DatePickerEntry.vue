<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, watch, type ComponentPublicInstance } from 'vue'
import { cn } from '../../../lib/cn'
import { focusRing } from '../../../lib/styles'
import { isSameDay } from '../Calendar/dateMath'
import { useFieldContext } from '../Field/useFieldContext'
import { useFormReset } from '../Field/useFormReset'
import { dateEntryFormat, type DatePart } from './dateEntry'
import DatePickerIcon from './DatePickerIcon.vue'

const props = defineProps<{
  value: Date | null
  locale: string
  placeholder?: string
  /** Names of the parts in the pattern (`YYYY`, `MM`, `DD`). */
  partNames: Record<DatePart, string>
  invalidText: string
  unavailableText: string
  openLabel: string
  unavailable: (date: Date) => boolean
  inputAttrs: Record<string, unknown>
  inputClass: string
  inputRef: (el: Element | ComponentPublicInstance | null) => void
  disabled: boolean
  readonly: boolean
  required: boolean
  invalid: boolean
  open: boolean
  contentId: string
}>()
const emit = defineEmits<{ commit: [value: Date | null]; open: []; toggle: [] }>()

const field = useFieldContext()
const entry = computed(() => dateEntryFormat(props.locale))
const pattern = computed(() => entry.value.order.map((p) => props.partNames[p]).join(entry.value.separator))
/** Typed text that is not accepted yet; null shows the value. */
const draft = ref<string | null>(null)
const problem = ref<'invalid' | 'unavailable' | null>(null)
const error = computed(() => (!problem.value ? '' : problem.value === 'invalid' ? props.invalidText.replace('{format}', () => pattern.value) : props.unavailableText))
const shown = computed(() => draft.value ?? (props.value ? entry.value.format(props.value) : ''))
const messageId = `${useId()}-entry-message`

const input = ref<HTMLInputElement | null>(null)
function setInput(el: Element | ComponentPublicInstance | null) {
  input.value = el as HTMLInputElement | null
  props.inputRef(el)
}
// The custom validity blocks a native submit while the text is not a usable date.
watch(
  error,
  (message) => {
    input.value?.setCustomValidity(message)
    field?.setNativeError?.(message)
  },
  { flush: 'post' },
)

onBeforeUnmount(() => error.value && field?.setNativeError?.(''))

function reset() {
  draft.value = null
  problem.value = null
}
watch(() => props.value?.getTime(), reset)
useFormReset(input, reset)
defineExpose({ reset })

function accept() {
  if (draft.value === null || props.disabled || props.readonly) return
  const text = draft.value.trim()
  const date = text ? entry.value.parse(text) : null
  if (text && (!date || props.unavailable(date))) {
    problem.value = date ? 'unavailable' : 'invalid'
    return
  }
  reset()
  if (date ? !isSameDay(date, props.value) : props.value) emit('commit', date)
}

function onInput(e: Event) {
  draft.value = (e.target as HTMLInputElement).value
  problem.value = null
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    accept()
    emit('open')
  } else if (e.key === 'Enter' && draft.value !== null) {
    // The hidden form value renders after this event, so this Enter only accepts the text.
    e.preventDefault()
    accept()
  } else if (e.key === 'Escape' && !props.open && draft.value !== null) {
    e.preventDefault()
    e.stopPropagation()
    reset()
  }
}
</script>

<template>
  <div data-slot="date-picker-entry">
    <div class="relative">
      <input
        :ref="setInput"
        type="text"
        data-slot="date-picker-input"
        autocomplete="off"
        :class="cn(inputClass, 'cursor-text select-text [unicode-bidi:plaintext] rtl:text-right')"
        :value="shown"
        :placeholder="placeholder ?? pattern"
        :disabled="disabled"
        :readonly="readonly"
        :aria-required="required ? 'true' : undefined"
        :aria-invalid="invalid || error ? 'true' : undefined"
        v-bind="inputAttrs"
        :aria-describedby="[inputAttrs['aria-describedby'], error && !field ? messageId : ''].filter(Boolean).join(' ') || undefined"
        @input="onInput"
        @blur="accept"
        @keydown="onKeydown"
      />
      <button
        type="button"
        data-slot="date-picker-trigger"
        aria-haspopup="dialog"
        :class="cn('absolute end-1 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none', focusRing)"
        :aria-label="openLabel"
        :aria-expanded="open ? 'true' : 'false'"
        :aria-controls="open ? contentId : undefined"
        :disabled="disabled || readonly"
        @click="emit('toggle')"
      >
        <DatePickerIcon />
      </button>
      <slot />
    </div>
    <p v-if="!field" :id="messageId" data-slot="date-picker-message" role="status" :class="error ? 'mt-1 text-sm text-destructive' : 'sr-only'">{{ error }}</p>
  </div>
</template>
