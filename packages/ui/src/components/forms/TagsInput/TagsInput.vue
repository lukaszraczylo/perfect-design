<script setup lang="ts">
import { fillTemplate } from '../../../lib/plural'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useAttrs, useId, watch, type ComponentPublicInstance, type HTMLAttributes } from 'vue'
import { faXmark } from '../../../lib/icons'
import { TagsInputInput, TagsInputItem, TagsInputItemDelete, TagsInputItemText, TagsInputRoot } from 'reka-ui'
import { cn } from '../../../lib/cn'
import { useInheritedDirection } from '../../../lib/use-direction'
import { useRequireAccessibleName } from '../../../lib/contract'
import Icon from '../../primitives/Icon/Icon.vue'
import { useConfigLabels, useConfigText } from '../../layout/ConfigProvider/config'
import { useRequiredProxy } from '../CheckboxCard/useRequiredProxy'
import { useRejectableModel } from '../Field/useControlledValue'
import { useFieldControl } from '../Field/useFieldContext'
import { useFormReset, useResetModel } from '../Field/useFormReset'
import FieldStatusIcon from '../Field/FieldStatusIcon.vue'
import { normalizeFieldSize, normalizeShape, normalizeStatus, normalizeVariant, type FieldShape, type FieldSize, type FieldStatus, type FieldVariant } from '../Field/field-variants'
import { TAGS_INPUT_ICON_TOP, TAGS_INPUT_TEXT, tagsInputVariants } from './variants'
import { useAnnouncer } from '../TimeInput/announce'

export type TagRejectReason = 'duplicate' | 'max' | 'invalid'

export interface TagsInputProps {
  modelValue?: string[] | null
  /** Initial tags when uncontrolled. */
  defaultValue?: string[]
  placeholder?: string
  /** Texts offered in the browser's suggestion list; choosing one adds it. Existing tags are left out. */
  suggestions?: string[]
  /** Maximum number of tags; further additions are rejected. 0 / omitted = unlimited. */
  max?: number
  disabled?: boolean
  required?: boolean
  /** Marks the field invalid (aria-invalid on the input, destructive styling). */
  invalid?: boolean
  /** Character (or RegExp) that commits the current text as a tag. Enter always commits. */
  delimiter?: string | RegExp
  /** Rewrites every new tag before it is compared and added, for example to lower case. An empty result adds nothing. */
  normalize?: (tag: string) => string
  /** Checks every new tag. A string (the reason) or `false` rejects it; typed text stays in the input. */
  validate?: (tag: string) => string | boolean | null | undefined
  /** Spoken when `validate` rejects a tag without its own reason: `Not accepted: x`. */
  invalidLabel?: string
  /** Also add the pending text when the input loses focus. */
  addOnBlur?: boolean
  /** Split pasted text on the delimiter and add each part. */
  addOnPaste?: boolean
  /** Form field name; renders a hidden input in a native form. */
  name?: string
  /** Accessible name of the text input (use when there is no `Field` label). */
  ariaLabel?: string
  /** Prefix of each remove button's accessible name (`Remove react`). */
  removeLabel?: string
  /** Spoken after a tag is added (polite live region): `Added react`. */
  addedLabel?: string
  /** Spoken after a tag is removed: `Removed react`. */
  removedLabel?: string
  /** Spoken when text matches an existing tag: `Already added: react`. */
  duplicateLabel?: string
  /** Spoken when `max` blocks an addition: `Tag limit reached: react`. */
  maxLabel?: string
  /** Height of the field and text size of the typing input: `xs`, `sm`, `md` (default) or `lg`. Tags wrap and grow the field. */
  size?: FieldSize
  /** Surface treatment: `outline` (default), `filled`, `underline` or `ghost`. */
  variant?: FieldVariant
  /** Corner shape: `rounded` (default), `pill` (a `rounded-xl` box, so wrapped tags are not clipped) or `square`. */
  shape?: FieldShape
  /** Validation status shown with an icon as well as colour. `error` also sets `aria-invalid`. */
  status?: FieldStatus
  /** Reading direction. Unset follows the ConfigProvider, then the page around the component. */
  dir?: 'ltr' | 'rtl'
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<TagsInputProps>(), {
  delimiter: ',',
  removeLabel: undefined,
  addedLabel: undefined,
  removedLabel: undefined,
  duplicateLabel: undefined,
  maxLabel: undefined,
  size: 'md',
  variant: 'outline',
  shape: 'rounded',
  status: 'default',
  dir: undefined,
})
const builtIn = useConfigText('tagsInput', props, { addedLabel: 'Added', removedLabel: 'Removed', duplicateLabel: 'Already added', maxLabel: 'Tag limit reached' })
const emit = defineEmits<{
  'update:modelValue': [value: string[]]
  /** A tag was added. */
  add: [tag: string]
  /** A tag was removed. */
  remove: [tag: string]
  /** The text matched an existing tag (case-sensitive) and was not added. */
  duplicate: [tag: string]
  /** Any rejected addition: duplicate, `max` reached, or refused by `validate` (then `message` holds its reason). */
  reject: [payload: { value: string; reason: TagRejectReason; message?: string }]
}>()
const bound = useResetModel(() => props.modelValue)
const dir = useInheritedDirection(() => props.dir)

const fieldStatus = computed(() => normalizeStatus(props.status))
const fieldSize = computed(() => normalizeFieldSize(props.size))
const control = useFieldControl({ invalid: () => props.invalid || fieldStatus.value === 'error', disabled: () => props.disabled, required: () => props.required })

const initial = [...(props.modelValue ?? props.defaultValue ?? [])]
const model = ref<string[]>([...initial])
watch(
  () => props.modelValue,
  (v) => {
    model.value = v ? [...v] : []
  },
  { deep: true },
)

const sameTags = (a: string[], b: string[]) => a.length === b.length && a.every((t, i) => t === b[i])
const settle = useRejectableModel(() => (props.modelValue === undefined ? undefined : [...(props.modelValue ?? [])]), model, [], sameTags)

/** The stored form of typed or pasted text. */
function prepare(raw: unknown): string {
  const text = String(raw).trim()
  return text && props.normalize ? props.normalize(text) : text
}
const configured = useConfigLabels('tagsInput', { invalid: 'Not accepted', removeTag: 'Remove {tag}' })
const removeName = (tag: unknown) => (props.removeLabel === undefined ? fillTemplate(configured.value.removeTag, { tag: String(tag) }) : `${props.removeLabel} ${tag}`)
/** Reason shown under the field after `validate` rejected the pending text. */
const rejected = ref<{ message: string } | null>(null)
const { message: status, announce } = useAnnouncer()
const uid = useId()
const listId = `tags-input-list-${uid}`
const offered = computed(() => (props.suggestions ?? []).filter((s) => !model.value.includes(prepare(s))))
const input = ref<ComponentPublicInstance | null>(null)
useRequireAccessibleName('TagsInput', () => input.value?.$el as HTMLElement | undefined, 'Wrap it in `Field` with a `label`, or set `ariaLabel` / `aria-labelledby`.')

function onUpdate(v: unknown) {
  const raw = Array.isArray(v) ? (v as string[]) : []
  const clean = raw.filter((t) => t !== '')
  const unchanged = sameTags(clean, model.value)
  model.value = clean
  if (!unchanged) {
    bound.sent()
    emit('update:modelValue', [...clean])
    settle()
  }
}

function onAdd(tag: unknown) {
  if (tag === '') return
  emit('add', tag as string)
  announce(`${builtIn.value.addedLabel} ${tag}`)
}

/** The focused remove button unmounts with its tag: keep the caret in the text input. */
function onRemove(tag: unknown) {
  emit('remove', tag as string)
  announce(`${builtIn.value.removedLabel} ${tag}`)
  void nextTick(() => (input.value?.$el as HTMLElement | undefined)?.focus())
}

function onInvalid(tag: unknown) {
  const value = String(tag)
  if (value === '') return
  const reason: TagRejectReason = props.max && model.value.length >= props.max ? 'max' : 'duplicate'
  if (reason === 'duplicate') emit('duplicate', value)
  emit('reject', { value, reason })
  announce(`${reason === 'max' ? builtIn.value.maxLabel : builtIn.value.duplicateLabel}: ${value}`)
}

/** True when `validate` refuses the tag; reports it. */
function refused(tag: string): boolean {
  if (!props.validate || !tag || model.value.includes(tag)) return false
  const verdict = props.validate(tag)
  if (verdict !== false && !(typeof verdict === 'string' && verdict)) return false
  const message = verdict || undefined
  rejected.value = { message: message ?? '' }
  emit('reject', { value: tag, reason: 'invalid', message })
  announce(message ?? `${props.invalidLabel ?? configured.value.invalid}: ${tag}`)
  return true
}

const textInput = (e: Event) => (e.target instanceof HTMLInputElement ? e.target : null)

// Capture on the root runs before reka reads the input, so refused text never becomes a tag.
function onKeydownCapture(e: KeyboardEvent) {
  const el = textInput(e)
  if (!el || e.key !== 'Enter' || e.isComposing || !refused(prepare(el.value))) return
  e.preventDefault()
  e.stopPropagation()
}

function onInputCapture(e: Event) {
  const el = textInput(e)
  if (!el) return
  rejected.value = null
  const { data, isComposing, inputType } = e as InputEvent
  // A pick from the suggestion list replaces the text in one step.
  if (inputType === 'insertReplacementText' && props.suggestions?.includes(el.value)) {
    e.stopPropagation()
    if (add(prepare(el.value))) el.value = ''
    return
  }
  const delimiter = props.delimiter
  if (isComposing || typeof data !== 'string' || !(delimiter === data || (delimiter instanceof RegExp && delimiter.test(data)))) return
  const text = el.value.replace(delimiter, '')
  if (!refused(prepare(text))) return
  el.value = text
  e.stopPropagation()
}

/** Refused text is hidden from reka's add-on-blur and put back after it, so other blur listeners still run. */
let held: string | null = null
function onBlurCapture(e: FocusEvent) {
  const el = textInput(e)
  if (!el || !props.addOnBlur || !refused(prepare(el.value))) return
  held = el.value
  el.value = ''
}
function onFocusout(e: FocusEvent) {
  const el = textInput(e)
  if (el && held !== null) el.value = held
  held = null
}

/** Adds one complete tag; false when it is refused. */
function add(tag: string): boolean {
  if (!tag || control.disabled.value || refused(tag)) return false
  if ((props.max && model.value.length >= props.max) || model.value.includes(tag)) {
    onInvalid(tag)
    return false
  }
  onUpdate([...model.value, tag])
  onAdd(tag)
  return true
}

/** Pasted lists are split here: reka would let empty segments take a `max` slot and skip `validate`. */
function onPaste(e: ClipboardEvent) {
  const el = textInput(e)
  if (!el || !props.addOnPaste || e.defaultPrevented || control.disabled.value) return
  e.preventDefault()
  const text = e.clipboardData?.getData('text') ?? ''
  rejected.value = null
  for (const part of props.delimiter ? text.split(props.delimiter) : [text]) add(prepare(part))
}

const root = ref<ComponentPublicInstance | null>(null)
const rootEl = computed(() => root.value?.$el as HTMLElement | undefined)

// Native listeners: a Vue listener on an ancestor makes reka's own one skip events of the mounting millisecond.
function listen(on: boolean) {
  const el = rootEl.value
  const method = on ? 'addEventListener' : 'removeEventListener'
  el?.[method]('keydown', onKeydownCapture as EventListener, true)
  el?.[method]('input', onInputCapture, true)
  el?.[method]('blur', onBlurCapture as EventListener, true)
  el?.[method]('focusout', onFocusout as EventListener)
  el?.[method]('paste', onPaste as EventListener)
}
onMounted(() => listen(true))
onBeforeUnmount(() => listen(false))
// Blocks the submit and reports to the Field; reka's own hidden input gets no `required`.
useRequiredProxy(
  () => rootEl.value,
  () => control.required.value && !model.value.length,
  () => control.disabled.value,
)

useFormReset(
  rootEl,
  (target) => {
    rejected.value = null
    const el = input.value?.$el as HTMLInputElement | undefined
    if (el) el.value = ''
    onUpdate(target ? [...((target.value ?? []) as string[])] : [...initial])
  },
  bound,
)

const attrs = useAttrs()
const statusId = `tags-input-status-${uid}`
const hasStatusText = computed(() => fieldStatus.value === 'success' || fieldStatus.value === 'warning')
// Field description, author `aria-describedby` and the hidden success / warning text.
const errorId = `tags-input-error-${uid}`
const describedBy = computed(
  () => [attrs['aria-describedby'], control.describedBy.value, hasStatusText.value ? statusId : undefined, rejected.value?.message ? errorId : undefined].filter(Boolean).join(' ') || undefined,
)

const rootClasses = computed(() =>
  cn(
    tagsInputVariants({ size: fieldSize.value, variant: normalizeVariant(props.variant), shape: normalizeShape(props.shape), status: fieldStatus.value, pad: fieldStatus.value === 'default' ? 'none' : 'status' }),
    control.invalid.value && 'border-destructive ring-3 ring-destructive/20 dark:ring-destructive/40',
    props.class,
  ),
)
</script>

<template>
  <TagsInputRoot
    ref="root"
    data-slot="tags-input"
    :dir="dir"
    :model-value="model"
    :delimiter="delimiter"
    :max="max"
    :disabled="control.disabled.value"
    :add-on-blur="addOnBlur"
    :name="name"
    :id="control.id.value"
    :convert-value="prepare"
    :data-disabled="control.disabled.value ? '' : undefined"
    :class="rootClasses"
    @update:model-value="onUpdate"
    @add-tag="onAdd"
    @remove-tag="onRemove"
    @invalid="onInvalid"
  >
    <TagsInputItem
      v-for="(tag, i) in model"
      :key="tag"
      :value="tag"
      data-slot="tags-input-item"
      class="inline-flex h-6 max-w-full items-center rounded-sm bg-secondary ps-2 pe-0 text-sm text-secondary-foreground data-[state=active]:ring-2 data-[state=active]:ring-ring forced-colors:data-[state=active]:outline-2 forced-colors:data-[state=active]:outline-solid pointer-coarse:h-9 data-[disabled]:border data-[disabled]:border-input data-[disabled]:bg-transparent data-[disabled]:text-muted-foreground"
    >
      <TagsInputItemText data-slot="tags-input-item-text" class="max-w-48 truncate" />
      <TagsInputItemDelete
        data-slot="tags-input-item-delete"
        :id="`${uid}-remove-${i}`"
        :aria-labelledby="`${uid}-remove-${i}`"
        :aria-label="removeName(tag)"
        class="inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground focus-visible:outline-hidden transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-solid data-[disabled]:pointer-events-none pointer-coarse:size-9"
      >
        <Icon :icon="faXmark" size="xs" />
      </TagsInputItemDelete>
    </TagsInputItem>
    <TagsInputInput
      ref="input"
      data-slot="tags-input-input"
      :placeholder="model.length ? undefined : placeholder"
      :aria-label="ariaLabel"
      :aria-invalid="control.invalid.value || rejected ? 'true' : undefined"
      :class="cn('min-w-24 flex-1 bg-transparent py-0.5 outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed', TAGS_INPUT_TEXT[fieldSize])"
      v-bind="$attrs"
      :aria-describedby="describedBy"
      :list="suggestions?.length ? listId : ($attrs.list as string | undefined)"
    />
    <datalist v-if="suggestions?.length" :id="listId" data-slot="tags-input-suggestions">
      <option v-for="s in offered" :key="s" :value="s" />
    </datalist>
    <FieldStatusIcon :status="fieldStatus" :id="statusId" :class="['translate-y-0', TAGS_INPUT_ICON_TOP[fieldSize]]" />
    <span v-if="rejected?.message" :id="errorId" data-slot="tags-input-error" class="w-full text-xs text-destructive">{{ rejected.message }}</span>
    <span data-slot="tags-input-status" role="status" class="sr-only">{{ status }}</span>
  </TagsInputRoot>
</template>
