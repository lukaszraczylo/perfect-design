<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch, type HTMLAttributes, type InputHTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'
import { violation } from '../../../lib/contract'
import { useConfigLabels, useConfigText } from '../../layout/ConfigProvider/config'
import { useRequiredProxy } from '../CheckboxCard/useRequiredProxy'
import { useRejectableModel } from '../Field/useControlledValue'
import { useFieldControl } from '../Field/useFieldContext'
import { useFormReset, useResetModel } from '../Field/useFormReset'
import { useAnnouncer, useFieldLabelId } from '../TimeInput/announce'
import { EDITABLE_SIZES, EDITABLE_VARIANTS, editableVariants, type EditableSize, type EditableVariant } from './variants'

export interface EditableLabels {
  /** Announced and shown while `save` is running. */
  saving: string
  /** Shown when `save` fails without an `Error` message. */
  saveFailed: string
  /** Shown when `validate` returns `false`. */
  invalid: string
}

const DEFAULT_LABELS: EditableLabels = { saving: 'Saving', saveFailed: 'Could not save', invalid: 'Not a valid value' }

export interface EditableProps {
  modelValue?: string | null
  /** Shown (muted) in preview mode and as the control placeholder while the value is empty. */
  placeholder?: string
  /**
   * What commits the draft. `both` (default): Enter and blur. `enter`: Enter only (blur cancels).
   * `blur`: blur only (Enter is ignored; blur commits). Escape always cancels.
   */
  submitMode?: 'both' | 'enter' | 'blur'
  /** How the preview enters edit mode. Enter, Space and F2 always work on the focused preview. */
  activationMode?: 'click' | 'dblclick' | 'focus'
  /** Edit with a `<textarea>`. Enter inserts a newline; Shift/Ctrl/Cmd+Enter commits (when submitMode allows Enter). */
  multiline?: boolean
  /** Rows of the textarea. */
  rows?: number
  disabled?: boolean
  readonly?: boolean
  required?: boolean
  invalid?: boolean
  size?: EditableSize
  /** Look before editing: `plain` (default, reads as text until hovered), `outline`, `filled` or `underline`. */
  variant?: EditableVariant
  /** Accessible name of the editing control and the preview button. */
  ariaLabel?: string
  /** Spoken after a commit (polite live region). */
  savedLabel?: string
  /** Spoken after the draft is discarded. */
  cancelledLabel?: string
  /** Longest text the editor accepts. */
  maxlength?: number
  /** Keyboard hint of the editor, for example `email` or `numeric`. */
  inputmode?: InputHTMLAttributes['inputmode']
  /** Native autocomplete token of the editor. */
  autocomplete?: string
  /** Form field name. A hidden input submits the committed value. */
  name?: string
  /** Checks a changed draft before it is committed. A string or `false` rejects it and keeps the editor open. */
  validate?: (value: string) => string | boolean | null | undefined
  /** Persists a changed draft. While its promise is pending the editor is read-only; a rejection keeps it open with the error. */
  save?: (value: string) => unknown
  /** Text of the pending and error states. */
  labels?: Partial<EditableLabels>
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<EditableProps>(), {
  submitMode: 'both',
  activationMode: 'click',
  rows: 3,
  size: 'md',
  variant: 'plain',
  savedLabel: undefined,
  cancelledLabel: undefined,
  autocomplete: 'off',
})
const text = useConfigText('editable', props, { savedLabel: 'Saved', cancelledLabel: 'Changes discarded' })
const emit = defineEmits<{
  'update:modelValue': [value: string]
  /** Draft committed (also fired when the value is unchanged). */
  submit: [value: string]
  /** Draft discarded; payload is the unchanged value. */
  cancel: [value: string]
  /** Edit mode entered. */
  edit: []
  /** `save` failed; payload is what it threw. */
  'save-error': [error: unknown]
}>()
const bound = useResetModel(() => props.modelValue)

const control = useFieldControl({ invalid: () => props.invalid, disabled: () => props.disabled, required: () => props.required })

const initial = props.modelValue ?? ''
const value = ref(initial)
watch(() => props.modelValue, (v) => (value.value = v ?? ''))

const settle = useRejectableModel(() => props.modelValue, value, '')
const root = ref<HTMLElement | null>(null)
useFormReset(
  root,
  (target) => {
    const start = target ? ((target.value ?? '') as string) : initial
    if (value.value === start) return
    value.value = start
    bound.sent()
    emit('update:modelValue', start)
    settle()
  },
  bound,
)

const configured = useConfigLabels('editable', DEFAULT_LABELS)
const label = (key: keyof EditableLabels) => props.labels?.[key] || configured.value[key]

const editing = ref(false)
const pending = ref(false)
const error = ref('')
const errorId = `editable-error-${useId()}`
const draft = ref('')
/** The value the editor opened with: an untouched draft must not overwrite a newer one. */
let base = ''
const field = ref<HTMLInputElement | HTMLTextAreaElement | null>(null)
const preview = ref<HTMLElement | null>(null)
const labelId = useFieldLabelId(() => control.id.value, preview)
// A name is required: the editing control has none of its own, and the preview would only read its current text.
// Registered after `useFieldLabelId`: the Field label id must be set before the name is checked.
onMounted(async () => {
  await nextTick()
  if (props.ariaLabel?.trim() || labelId.value) return
  violation('Editable', 'requires-accessible-name', 'needs an accessible name. Set `ariaLabel` or wrap it in `Field` with a `label`.')
})
const { message: status, announce } = useAnnouncer()
let suppressFocusEdit = false
const locked = computed(() => control.disabled.value || props.readonly)
// The edit field exists only while editing, so it cannot block a submit on its own.
useRequiredProxy(
  () => root.value,
  () => control.required.value && !props.readonly && value.value === '',
  () => control.disabled.value,
)

let alive = true
onBeforeUnmount(() => (alive = false))

function edit() {
  if (locked.value || editing.value) return
  draft.value = base = value.value
  error.value = ''
  editing.value = true
  emit('edit')
  void nextTick(() => {
    if (!alive) return
    field.value?.focus()
    field.value?.select()
  })
}

/** After a keyboard commit/cancel the input unmounts; give focus back to the preview (in `focus` mode without re-entering edit mode). */
function restoreFocus() {
  void nextTick(() => {
    if (!alive || !preview.value) return
    suppressFocusEdit = true
    preview.value.focus()
    suppressFocusEdit = false
  })
}

function onPreviewFocus() {
  if (props.activationMode === 'focus' && !suppressFocusEdit) edit()
}

function finish(next: string, refocus: boolean) {
  editing.value = false
  if (next !== value.value) {
    value.value = next
    bound.sent()
    emit('update:modelValue', next)
    settle()
  }
  emit('submit', next)
  announce(`${text.value.savedLabel}${next ? `: ${next}` : ''}`)
  if (refocus) restoreFocus()
}

function fail(reason: unknown) {
  error.value = (reason instanceof Error && reason.message) || label('saveFailed')
  emit('save-error', reason)
}

async function settleSave(result: PromiseLike<unknown>, next: string) {
  pending.value = true
  announce(label('saving'))
  try {
    await result
  } catch (reason) {
    pending.value = false
    fail(reason)
    return
  }
  pending.value = false
  // Focus moves back to the preview only if the user has not left the editor in the meantime.
  if (alive) finish(next, document.activeElement === field.value)
}

function submit(refocus = false) {
  if (!editing.value || pending.value) return
  const next = draft.value === base ? value.value : draft.value
  if (next !== value.value) {
    const verdict = props.validate?.(next)
    if (verdict === false || (typeof verdict === 'string' && verdict)) {
      error.value = verdict || label('invalid')
      return
    }
    if (props.save) {
      let result: unknown
      try {
        result = props.save(next)
      } catch (reason) {
        fail(reason)
        return
      }
      if (typeof (result as PromiseLike<unknown> | undefined)?.then === 'function') {
        void settleSave(result as PromiseLike<unknown>, next)
        return
      }
    }
  }
  finish(next, refocus)
}

function cancel(refocus = false) {
  if (!editing.value || pending.value) return
  editing.value = false
  emit('cancel', value.value)
  announce(text.value.cancelledLabel)
  if (refocus) restoreFocus()
}

function onFieldInput(e: Event) {
  draft.value = (e.target as HTMLInputElement | HTMLTextAreaElement).value
  error.value = ''
}

function onFieldKeydown(e: KeyboardEvent) {
  // Keys that drive an IME (Escape cancels the candidate) are not editor commands.
  if (e.isComposing || e.keyCode === 229) return
  if (e.key === 'Escape') {
    e.preventDefault()
    return cancel(true)
  }
  if (e.key !== 'Enter' || props.submitMode === 'blur') return
  if (props.multiline && !(e.shiftKey || e.ctrlKey || e.metaKey)) return
  e.preventDefault()
  submit(true)
}

function onBlur() {
  if (props.submitMode === 'enter') cancel()
  else submit()
}

function onPreviewKeydown(e: KeyboardEvent) {
  if (e.key === 'F2' || e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    edit()
  }
}

defineExpose({ edit, submit, cancel, editing })

const fieldAttrs = computed(() => ({
  id: control.id.value,
  placeholder: props.placeholder,
  'aria-label': props.ariaLabel,
  autocomplete: props.autocomplete,
  maxlength: props.maxlength,
  inputmode: props.inputmode,
  readonly: pending.value || undefined,
  'aria-busy': pending.value ? ('true' as const) : undefined,
  'aria-describedby': [control.describedBy.value, error.value ? errorId : ''].filter(Boolean).join(' ') || undefined,
  'aria-invalid': control.invalid.value || error.value ? ('true' as const) : undefined,
  required: control.required.value || undefined,
}))
const isEmpty = computed(() => value.value === '')
/** Name of the preview button: the control's purpose plus the visible text (contains the visible text, WCAG 2.5.3). */
const previewLabel = computed(() => {
  if (!props.ariaLabel || locked.value) return undefined
  const shown = isEmpty.value ? props.placeholder : value.value
  return shown ? `${props.ariaLabel}: ${shown}` : props.ariaLabel
})
const previewLabelledby = computed(() => (!props.ariaLabel && labelId.value && control.id.value && !locked.value ? `${labelId.value} ${control.id.value}` : undefined))
const look = computed(() => ({
  size: EDITABLE_SIZES.includes(props.size) ? props.size : ('md' as const),
  variant: EDITABLE_VARIANTS.includes(props.variant) ? props.variant : ('plain' as const),
}))
const rootClasses = computed(() => cn('block w-full min-w-0', props.class))
</script>

<template>
  <div ref="root" data-slot="editable" :data-editing="editing ? '' : undefined" :data-pending="pending ? '' : undefined" :data-invalid="error ? '' : undefined" :data-disabled="control.disabled.value ? '' : undefined" :class="rootClasses">
    <textarea
      v-if="editing && multiline"
      ref="field"
      data-slot="editable-input"
      v-bind="fieldAttrs"
      :value="draft"
      :rows="rows"
      :class="cn(editableVariants({ ...look, state: 'editing' }), 'resize-y')"
      @input="onFieldInput"
      @keydown="onFieldKeydown"
      @blur="onBlur"
    />
    <input
      v-else-if="editing"
      ref="field"
      data-slot="editable-input"
      type="text"
      enterkeyhint="done"
      v-bind="fieldAttrs"
      :value="draft"
      :class="editableVariants({ ...look, state: 'editing' })"
      @input="onFieldInput"
      @keydown="onFieldKeydown"
      @blur="onBlur"
    />
    <span
      v-else
      ref="preview"
      data-slot="editable-preview"
      :id="control.id.value"
      :aria-describedby="control.describedBy.value"
      :role="locked ? undefined : 'button'"
      :tabindex="locked ? undefined : 0"
      :aria-label="previewLabel"
      :aria-labelledby="previewLabelledby"
      :aria-disabled="control.disabled.value ? 'true' : undefined"
      :data-readonly="readonly ? '' : undefined"
      :data-empty="isEmpty ? '' : undefined"
      :class="editableVariants({ ...look, state: 'preview' })"
      @click="activationMode === 'click' && edit()"
      @dblclick="activationMode === 'dblclick' && edit()"
      @focus="onPreviewFocus"
      @keydown="onPreviewKeydown"
    >{{ isEmpty ? placeholder : value }}</span>
    <span v-if="pending" data-slot="editable-pending" aria-hidden="true" class="mt-1 block text-xs text-muted-foreground">{{ label('saving') }}</span>
    <span v-if="editing && error" :id="errorId" data-slot="editable-error" role="alert" class="mt-1 block text-xs text-destructive">{{ error }}</span>
    <input v-if="name" data-slot="editable-form-input" type="hidden" :name="name" :value="value" :disabled="control.disabled.value || undefined" />
    <span data-slot="editable-status" role="status" class="sr-only">{{ status }}</span>
  </div>
</template>
