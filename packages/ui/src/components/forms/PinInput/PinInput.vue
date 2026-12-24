<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useAttrs, useId, watch, type HTMLAttributes } from 'vue'
import { PinInputInput, PinInputRoot } from 'reka-ui'
import { cn } from '../../../lib/cn'
import { useInheritedDirection } from '../../../lib/use-direction'
import { requireText, useRequireAccessibleName } from '../../../lib/contract'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import { formatLabel } from '../Field/format-label'
import { useRejectableModel } from '../Field/useControlledValue'
import { useFieldControl } from '../Field/useFieldContext'
import { useFormReset, useResetModel } from '../Field/useFormReset'
import { useNativeValidation } from '../Field/useNativeValidation'
import FieldStatusIcon from '../Field/FieldStatusIcon.vue'
import { normalizeFieldSize, normalizeShape, normalizeStatus, normalizeVariant, type FieldShape, type FieldSize, type FieldStatus, type FieldVariant } from '../Field/field-variants'
import { pinInputCellVariants } from './variants'

export interface PinInputLabels {
  /** Name of one cell; `{label}`, `{index}` and `{count}` are replaced. */
  cell: string
  /** `{label}` of a number cell. */
  digit: string
  /** `{label}` of a text cell. */
  character: string
}

const DEFAULT_LABELS: PinInputLabels = { cell: '{label} {index} of {count}', digit: 'Digit', character: 'Character' }

export interface PinInputProps {
  /** The code as ONE string, e.g. `'123'` while typing a 6-digit code. */
  modelValue?: string | null
  /** Number of cells. */
  length?: number
  /** `number` restricts input to digits and shows a numeric keypad. */
  type?: 'text' | 'number'
  /** Hide characters (password-style). */
  mask?: boolean
  /** One-time-code mode: autocomplete="one-time-code" and cells must be filled in order. */
  otp?: boolean
  disabled?: boolean
  required?: boolean
  /** Marks every cell invalid (aria-invalid, destructive styling). */
  invalid?: boolean
  /** Placeholder shown in each empty cell (e.g. `○`). */
  placeholder?: string
  /** Form field name; a hidden input carries the joined code. */
  name?: string
  /** Accessible name prefix of each cell: `Digit 1 of 6`. Defaults to `Digit` (number) or `Character` (text). */
  cellLabel?: string
  /** Translatable parts of the cell names. */
  labels?: Partial<PinInputLabels>
  /** Cell size: `xs`, `sm`, `md` (default, 40px) or `lg`. */
  size?: FieldSize
  /** Surface of every cell: `outline` (default), `filled`, `underline` or `ghost`. */
  variant?: FieldVariant
  /** Corner shape of every cell: `rounded` (default), `pill` (circular cells) or `square`. */
  shape?: FieldShape
  /** Validation status of the whole code, shown with one icon after the last cell as well as colour. `error` also sets `aria-invalid` on every cell. */
  status?: FieldStatus
  /** Cells per group, with a separator between groups (`3` draws `123-456`). Unset draws none. */
  groupSize?: number
  /** Reading direction of the cells. Unset follows the ConfigProvider, then the page; `number` codes stay left to right. */
  dir?: 'ltr' | 'rtl'
  /** Extra classes for every cell (the `class` prop styles the root). */
  cellClass?: HTMLAttributes['class']
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<PinInputProps>(), { length: 6, type: 'text', size: 'md', variant: 'outline', shape: 'rounded', status: 'default', dir: undefined, groupSize: undefined })
defineSlots<{
  /** Content between two groups; `-` by default. Decorative. */
  separator?: () => unknown
}>()
const emit = defineEmits<{
  'update:modelValue': [value: string]
  /** Fires with the full joined code once every cell is filled. */
  complete: [value: string]
}>()
const bound = useResetModel(() => props.modelValue)

const fieldStatus = computed(() => normalizeStatus(props.status))
const control = useFieldControl({ invalid: () => props.invalid || fieldStatus.value === 'error', disabled: () => props.disabled, required: () => props.required })

const uid = useId()
const inherited = useInheritedDirection(() => props.dir)
// Digits are read left to right in every script.
const dir = computed(() => (props.type === 'number' ? (props.dir ?? 'ltr') : inherited.value))
const rootRef = ref<{ $el: HTMLElement } | null>(null)
// The Field `<label for>` points at a hidden input, so it does not name the group: use aria-labelledby.
const fieldLabelId = ref<string>()
onMounted(() => {
  const id = control.id.value
  const root = rootRef.value?.$el?.getRootNode() as Document | ShadowRoot | undefined
  if (!id || !root?.querySelectorAll) return
  const label = Array.from(root.querySelectorAll<HTMLLabelElement>('label[for]')).find((l) => l.htmlFor === id)
  if (!label) return
  if (!label.id) label.id = `pin-input-label-${uid}`
  fieldLabelId.value = label.id
})

// Registered after the hook above: the Field label id must be set before the name is checked.
useRequireAccessibleName('PinInput', () => rootRef.value?.$el, 'Wrap it in `Field` with a `label`, or set `aria-label` / `aria-labelledby` on it. The cells are named, the group is not.')
onMounted(() => {
  if (props.cellLabel !== undefined) requireText('PinInput', 'cellLabel', props.cellLabel, 'It prefixes the name of every cell; leave it unset for the default.')
})

type Cell = string | number | undefined

const count = computed(() => Math.max(1, Math.floor(props.length) || 1))

/** String -> per-cell array. Digits only in number mode; extra characters are dropped. */
function toCells(value: string | null | undefined): Cell[] {
  const chars = Array.from(value ?? '')
  if (props.type === 'number') return chars.filter((c) => /^\d$/.test(c)).slice(0, count.value).map(Number)
  return chars.slice(0, count.value)
}

const groups = computed(() => (Number.isInteger(props.groupSize) && props.groupSize! > 0 && props.groupSize! < count.value ? props.groupSize! : 0))

const join = (cells: Cell[]) => cells.map((c) => c ?? '').join('')

// Cells are kept as an array internally so a gap (an empty cell in the middle) keeps its position;
// the public v-model is the joined string.
const initial = props.modelValue
const cells = ref<Cell[]>(toCells(initial))
watch(
  () => props.modelValue,
  (v) => {
    if ((v ?? '') !== join(cells.value)) cells.value = toCells(v)
  },
)

const filled = (c: Cell) => c !== undefined && c !== ''

function onUpdate(v: unknown) {
  const next = (Array.isArray(v) ? (v as Cell[]) : []).slice(0, count.value)
  cells.value = next
  const joined = join(next)
  bound.sent()
  emit('update:modelValue', joined)
  settle()
  if (Array.from({ length: count.value }, (_, i) => next[i]).every(filled)) emit('complete', joined)
}

const settle = useRejectableModel(
  () => (props.modelValue === undefined ? undefined : toCells(props.modelValue)),
  cells,
  [],
  (a, b) => join(a) === join(b),
)

const configured = useConfigLabels('pinInput', DEFAULT_LABELS)
const text = (key: keyof PinInputLabels) => props.labels?.[key] || configured.value[key]
const noun = computed(() => props.cellLabel ?? text(props.type === 'number' ? 'digit' : 'character'))
const cellName = (i: number) => formatLabel(text('cell'), { label: noun.value, index: i + 1, count: count.value })

const rootEl = computed(() => rootRef.value?.$el as HTMLElement | undefined)
const cellEls = () => Array.from(rootEl.value?.querySelectorAll<HTMLInputElement>('[data-slot=pin-input-cell]') ?? [])

/**
 * Autofill and password managers can write the whole code into one cell with an `input` event without `data`;
 * reka would keep only its last character.
 */
function onInputCapture(e: Event) {
  const { data, isComposing } = e as InputEvent
  const target = e.target as HTMLInputElement
  const index = cellEls().indexOf(target)
  if (index < 0 || data || isComposing || target.value.length < 2) return
  e.stopPropagation()
  const chars = Array.from(target.value).filter((c) => props.type !== 'number' || /^\d$/.test(c))
  const start = chars.length >= count.value ? 0 : index
  const next: Cell[] = Array.from({ length: count.value }, (_, i) => cells.value[i])
  chars.slice(0, count.value - start).forEach((c, i) => (next[start + i] = props.type === 'number' ? Number(c) : c))
  while (next.length && !filled(next.at(-1))) next.pop()
  target.value = String(next[index] ?? '')
  cellEls()[Math.min(start + chars.length, count.value - 1)]?.focus()
  onUpdate(next)
}

// A native listener: a Vue listener on an ancestor makes reka's own one skip events of the mounting millisecond.
onMounted(() => rootEl.value?.addEventListener('input', onInputCapture, true))
onBeforeUnmount(() => rootEl.value?.removeEventListener('input', onInputCapture, true))

// reka's hidden input is the one that takes part in constraint validation.
const formInput = ref<HTMLInputElement | null>(null)
onMounted(() => (formInput.value = rootEl.value?.querySelector<HTMLInputElement>('input:not([data-slot])') ?? null))
useNativeValidation(formInput)

useFormReset(rootEl, (target) => {
  const next = toCells(target ? (target.value as string) : initial)
  if (join(next) !== join(cells.value)) {
    cells.value = next
    bound.sent()
    emit('update:modelValue', join(next))
    settle()
  }
  // The browser empties the cells, which have no value attribute to fall back to.
  void nextTick(() => cellEls().forEach((el, i) => (el.value = String(cells.value[i] ?? ''))))
}, bound)

const cellClasses = computed(() =>
  cn(
    // Cells shrink on narrow screens (min-w-0) instead of overflowing; 44px on coarse pointers.
    pinInputCellVariants({ size: normalizeFieldSize(props.size), variant: normalizeVariant(props.variant), shape: normalizeShape(props.shape), status: fieldStatus.value }),
    props.cellClass,
  ),
)

const attrs = useAttrs()
const statusId = `pin-input-status-${uid}`
// Field description, author `aria-describedby` and the hidden success / warning text.
const describedBy = computed(
  () => [attrs['aria-describedby'], control.describedBy.value, fieldStatus.value === 'success' || fieldStatus.value === 'warning' ? statusId : undefined].filter(Boolean).join(' ') || undefined,
)
</script>

<template>
  <PinInputRoot
    ref="rootRef"
    :dir="dir"
    data-slot="pin-input"
    role="group"
    :model-value="cells as never"
    :type="type"
    :mask="mask"
    :otp="otp"
    :placeholder="placeholder"
    :disabled="control.disabled.value"
    :required="control.required.value || undefined"
    :name="name"
    :id="control.id.value"
    :data-invalid="control.invalid.value ? '' : undefined"
    :aria-labelledby="fieldLabelId"
    :class="cn('inline-flex max-w-full items-center gap-2', props.class)"
    v-bind="$attrs"
    :aria-describedby="describedBy"
    @update:model-value="onUpdate"
  >
    <template v-for="(_, i) in count" :key="i">
      <span v-if="groups && i && i % groups === 0" data-slot="pin-input-separator" aria-hidden="true" class="shrink-0 text-muted-foreground select-none">
        <slot name="separator">-</slot>
      </span>
      <PinInputInput
        :index="i"
        data-slot="pin-input-cell"
        :aria-label="cellName(i)"
        :autocomplete="otp && i === 0 ? 'one-time-code' : 'off'"
        :aria-invalid="control.invalid.value ? 'true' : undefined"
        :class="cellClasses"
      />
    </template>
    <FieldStatusIcon :status="fieldStatus" :id="statusId" class="relative end-auto top-auto shrink-0 translate-y-0" />
  </PinInputRoot>
</template>
