<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, onMounted, shallowRef, useId, watch, type HTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'
import { violation } from '../../../lib/contract'
import { faXmark } from '../../../lib/icons'
import { floatingSurface, focusRing } from '../../../lib/styles'
import Icon from '../../primitives/Icon/Icon.vue'
import Calendar, { type CalendarLabels, type CalendarProps } from '../Calendar/Calendar.vue'
import { addDays, compareDays, formatDateIntl, formatISODate, isDateDisabled as dayDisabled, isSameDay, toRange, type CalendarRange, type CalendarValue } from '../Calendar/dateMath'
import { dayInZone, pickerZone } from '../Calendar/zone'
import FieldStatusIcon from '../Field/FieldStatusIcon.vue'
import { FIELD_STATUS_PAD, normalizeShape, normalizeStatus, normalizeVariant, type FieldShape, type FieldStatus, type FieldVariant } from '../Field/field-variants'
import { useFieldControl } from '../Field/useFieldContext'
import { useFormReset, useResetModel } from '../Field/useFormReset'
import DatePickerIcon from '../DatePicker/DatePickerIcon.vue'
import PickerFormInput from '../DatePicker/PickerFormInput.vue'
import { useConfig, useConfigLabels } from '../../layout/ConfigProvider/config'
import { usePickerDropdown } from '../DatePicker/usePickerDropdown'
import { usePickerTrigger, useRequirePickerName } from '../DatePicker/usePickerTrigger'
import { DATE_PICKER_SIZES, datePickerVariants, type DatePickerSize } from '../DatePicker/variants'

/** A shortcut shown beside the calendar: choosing it sets the range and closes the dropdown. */
export interface DateRangePreset {
  label: string
  range: CalendarRange
}

export interface DateRangePickerProps {
  /** v-model: `{ start, end }` (start <= end; a reversed value is normalised for display) or null. Wrong shapes count as empty. */
  modelValue?: CalendarRange | null
  /** Text shown while empty. */
  placeholder?: string
  /** IANA zone for today and for the day of values and presets with a time of day. Default: the ConfigProvider `timeZone`, else the device zone. */
  timeZone?: string
  /** BCP 47 locale for the calendar and the displayed value. */
  locale?: string
  /** Intl.DateTimeFormat options applied to both ends of the displayed value. */
  format?: Intl.DateTimeFormatOptions
  /** Form field name. Adds hidden inputs `name[from]` and `name[to]` that submit ISO dates (`2024-05-01`) with a native form. A required, empty picker blocks the submit. */
  name?: string
  min?: Date
  max?: Date
  /** Return true to disable a day. */
  isDateDisabled?: (date: Date) => boolean
  /** First weekday, 0 (Sunday) - 6 (Saturday). Default from the locale. */
  weekStart?: number
  /** Months shown side by side in the dropdown: 1, 2 or 3. */
  numberOfMonths?: 1 | 2 | 3
  /** Adds a column with the ISO week number to the calendar. */
  weekNumbers?: boolean
  /** `dropdown` turns the calendar headings into month and year selects. */
  captionLayout?: CalendarProps['captionLayout']
  /** Built-in text of the calendar; see `Calendar` `labels`. */
  calendarLabels?: Partial<CalendarLabels>
  /** Shortcut ranges shown as a button list beside the calendar (above it on narrow screens). Entries with a blank label or an invalid range are not shown. */
  presets?: DateRangePreset[]
  /** Accessible name of the presets group. Translate it. */
  presetsLabel?: string
  /** Show a clear button while a value is set. */
  clearable?: boolean
  disabled?: boolean
  /** Shows the value but cannot be opened or cleared. */
  readonly?: boolean
  required?: boolean
  /** Marks the field invalid (aria-invalid) and applies destructive styling. */
  invalid?: boolean
  size?: DatePickerSize
  /** Trigger surface: `outline` (default), `filled`, `underline` or `ghost`. Unknown values fall back to `outline`. */
  variant?: FieldVariant
  /** Trigger corners: `rounded` (default), `pill` or `square`. */
  shape?: FieldShape
  /** `success`, `warning` or `error` colour the border and add an icon with hidden text; `error` also sets `aria-invalid`. */
  status?: FieldStatus
  /** Hidden text of the success and warning icons. Defaults to the English text. */
  statusLabel?: string
  /** Controlled open state (v-model:open). Uncontrolled when omitted. */
  open?: boolean
  /** Which trigger edge the dropdown aligns to. */
  align?: 'start' | 'end'
  clearLabel?: string
  /** Visually hidden description added to the trigger while `required` (aria-required is not allowed on a button). */
  requiredLabel?: string
  /** aria-label of the dropdown dialog. */
  dialogLabel?: string
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<DateRangePickerProps>(), {
  format: () => ({ dateStyle: 'medium' }),
  numberOfMonths: 1,
  open: undefined,
  captionLayout: 'label',
  variant: 'outline',
  shape: 'rounded',
  status: 'default',
  align: 'start',
  presets: undefined,
})
const emit = defineEmits<{
  'update:modelValue': [value: CalendarRange | null]
  'update:open': [value: boolean]
}>()
const bound = useResetModel(() => props.modelValue)

const control = useFieldControl({ invalid: () => props.invalid || props.status === 'error', disabled: () => props.disabled, required: () => props.required })
const contentId = useId()
const statusId = `${useId()}-status`
const status = computed(() => normalizeStatus(props.status))
const { valueId, requiredId, triggerAttrs } = usePickerTrigger({
  id: () => control.id.value,
  describedBy: () => [control.describedBy.value, status.value === 'success' || status.value === 'warning' ? statusId : ''].filter(Boolean).join(' ') || undefined,
  required: () => control.required.value,
})

// Precedence: the prop, then a surrounding ConfigProvider (`dateRangePicker.*`, `locale`, `size`), then the built-in default.
const config = useConfig()
const labels = useConfigLabels('dateRangePicker', { placeholder: 'Pick a date range', clear: 'Clear date range', required: 'Required', dialog: 'Choose date range', presets: 'Presets' })
const placeholderText = computed(() => props.placeholder ?? labels.value.placeholder)
const clearText = computed(() => props.clearLabel ?? labels.value.clear)
const requiredText = computed(() => props.requiredLabel ?? labels.value.required)
const dialogText = computed(() => props.dialogLabel ?? labels.value.dialog)
const presetsText = computed(() => props.presetsLabel ?? labels.value.presets)
const wantedSize = computed<DatePickerSize>(() => {
  const size = (props.size ?? config.value.size) as DatePickerSize
  return DATE_PICKER_SIZES.includes(size) ? size : 'md'
})
const localeTag = computed(() => props.locale ?? config.value.locale ?? 'en')
const instance = getCurrentInstance()
const inner = shallowRef<unknown>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (inner.value = v),
)
const zone = computed(() => pickerZone(props.timeZone, config.value.timeZone))
function rangeOf(v: unknown): CalendarRange | null {
  const r = v as Partial<CalendarRange> | null | undefined
  return toRange({ start: dayInZone(r?.start, zone.value), end: dayInZone(r?.end, zone.value) })
}
const value = computed(() => rangeOf(inner.value))
const text = computed(() => {
  const r = value.value
  if (!r) return ''
  const start = formatDateIntl(r.start, localeTag.value, props.format)
  return isSameDay(r.start, r.end) ? start : `${start} – ${formatDateIntl(r.end, localeTag.value, props.format)}`
})

const { rootRef, triggerRef, calendarRef, isOpen, setOpen, toggle, onKeydown, onFocusout } = usePickerDropdown({
  open: () => props.open,
  canOpen: () => !control.disabled.value && !props.readonly,
  onOpenChange: (v) => emit('update:open', v),
})
useRequirePickerName('DateRangePicker', () => triggerRef.value, valueId, () => ({ clearable: props.clearable, clearLabel: clearText.value, dialogLabel: dialogText.value }))

function commit(next: CalendarRange | null) {
  inner.value = next
  bound.sent()
  emit('update:modelValue', next)
  // A controlled parent that ignores the update keeps the old prop: show that, not our optimistic value.
  const vnodeProps = instance?.vnode.props ?? {}
  if ('modelValue' in vnodeProps || 'model-value' in vnodeProps) void nextTick(() => (inner.value = props.modelValue))
}

const initial = rangeOf(props.modelValue)
useFormReset(
  rootRef,
  (target) => {
    const start = target ? rangeOf(target.value) : initial
    const now = value.value
    if (start ? now && isSameDay(start.start, now.start) && isSameDay(start.end, now.end) : !now) return
    commit(start)
  },
  bound,
)

/** The calendar only emits once both ends are chosen, so this is the moment to close. */
function onPick(v: CalendarValue) {
  const range = toRange(v)
  if (!range) return
  commit(range)
  setOpen(false, true)
}

const presetList = computed(() =>
  (Array.isArray(props.presets) ? props.presets : []).flatMap((p, index) => {
    const range = rangeOf(p?.range)
    const label = typeof p?.label === 'string' ? p.label.trim() : ''
    return range && label ? [{ key: `${index}-${label}`, label, range, disabled: presetOutOfBounds(range), pressed: !!value.value && isSameDay(value.value.start, range.start) && isSameDay(value.value.end, range.end) }] : []
  }),
)
/** Longest preset checked day by day against `isDateDisabled`; longer ones are checked at their ends only. */
const PRESET_SCAN_DAYS = 3660
/** True when a preset leaves min/max (swapped when reversed, like the calendar) or contains a disabled day. */
function presetOutOfBounds(r: CalendarRange): boolean {
  const opts = { min: props.min, max: props.max, isDisabled: props.isDateDisabled }
  if (compareDays(r.end, addDays(r.start, PRESET_SCAN_DAYS)) > 0) return dayDisabled(r.start, opts) || dayDisabled(r.end, opts)
  for (let d = r.start; compareDays(d, r.end) <= 0; d = addDays(d, 1)) if (dayDisabled(d, opts)) return true
  return false
}
function pickPreset(r: CalendarRange) {
  commit(r)
  setOpen(false, true)
}
// A preset without a label or with a broken range would silently not appear.
onMounted(async () => {
  await nextTick()
  if (Array.isArray(props.presets) && props.presets.length > presetList.value.length) {
    violation('DateRangePicker', 'requires-preset', 'requires every entry of `presets` to have a non-empty `label` and a `range` with valid `start` and `end` dates.')
  }
})

function clear() {
  commit(null)
  setOpen(false)
  void nextTick(() => triggerRef.value?.focus())
}

const showClear = computed(() => props.clearable && !!value.value && !control.disabled.value && !props.readonly)

const triggerClasses = computed(() =>
  cn(
    datePickerVariants({
      size: wantedSize.value,
      variant: normalizeVariant(props.variant),
      shape: normalizeShape(props.shape),
      status: status.value,
    }),
    showClear.value ? 'pe-16' : status.value !== 'default' && FIELD_STATUS_PAD,
    props.class,
  ),
)
const contentClasses = computed(() => cn(floatingSurface, 'absolute top-full mt-1 w-full min-w-69 p-3 sm:w-max', props.align === 'end' ? 'end-0' : 'start-0'))
const PRESET =
  'inline-flex h-8 shrink-0 items-center rounded-md px-2 text-start text-sm transition-colors hover:bg-accent hover:text-accent-foreground aria-pressed:bg-accent aria-pressed:font-medium aria-pressed:text-accent-foreground disabled:pointer-events-none disabled:opacity-40 pointer-coarse:min-h-11 motion-reduce:transition-none forced-colors:aria-pressed:border-2 ' +
  focusRing
const CLEAR =
  'absolute end-9 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:text-foreground motion-reduce:transition-none ' +
  focusRing
</script>

<template>
  <div
    ref="rootRef"
    data-slot="date-range-picker"
    class="relative w-full"
    :data-state="isOpen ? 'open' : 'closed'"
    @keydown="onKeydown"
    @focusout="onFocusout"
  >
    <button
      ref="triggerRef"
      type="button"
      data-slot="date-range-picker-trigger"
      aria-haspopup="dialog"
      :class="triggerClasses"
      :disabled="control.disabled.value"
      :data-placeholder="text ? undefined : ''"
      :data-readonly="readonly || undefined"
      :aria-expanded="isOpen ? 'true' : 'false'"
      :aria-controls="isOpen ? contentId : undefined"
      :aria-invalid="control.invalid.value ? 'true' : undefined"
      v-bind="triggerAttrs()"
      @click="toggle"
      @keydown.down.prevent="setOpen(true)"
    >
      <span :id="valueId" data-slot="date-range-picker-value" class="min-w-0 truncate">{{ text || placeholderText }}</span>
      <DatePickerIcon />
    </button>
    <FieldStatusIcon :status="status" :id="statusId" :label="statusLabel" />
    <span v-if="control.required.value" :id="requiredId" data-slot="date-range-picker-required" class="sr-only">{{ requiredText }}</span>
    <button
      v-if="showClear"
      type="button"
      data-slot="date-range-picker-clear"
      :aria-label="clearText"
      :class="CLEAR"
      @click="clear"
    >
      <Icon :icon="faXmark" size="sm" />
    </button>
    <template v-if="name || control.required.value">
      <PickerFormInput
        v-for="end in (['from', 'to'] as const)"
        :key="end"
        :name="name ? `${name}[${end}]` : undefined"
        :value="value ? formatISODate(end === 'from' ? value.start : value.end) : ''"
        :required="control.required.value"
        :disabled="control.disabled.value"
        @invalid="triggerRef?.focus()"
      />
    </template>
    <div v-if="isOpen" :id="contentId" role="dialog" data-slot="date-range-picker-content" :aria-label="dialogText" :class="contentClasses">
      <div :class="presetList.length ? 'flex flex-col gap-3 sm:flex-row' : undefined">
      <div
        v-if="presetList.length"
        role="group"
        data-slot="date-range-picker-presets"
        :aria-label="presetsText"
        class="flex flex-wrap gap-1 sm:w-36 sm:flex-col sm:flex-nowrap sm:border-e sm:pe-3"
      >
        <button
          v-for="p in presetList"
          :key="p.key"
          type="button"
          data-slot="date-range-picker-preset"
          :class="PRESET"
          :aria-pressed="p.pressed ? 'true' : 'false'"
          :disabled="p.disabled"
          @click="pickPreset(p.range)"
        >
          {{ p.label }}
        </button>
      </div>
      <Calendar
        ref="calendarRef"
        variant="ghost"
        mode="range"
        :size="wantedSize"
        :model-value="value"
        :number-of-months="numberOfMonths"
        :week-numbers="weekNumbers"
        :caption-layout="captionLayout"
        :labels="calendarLabels"
        :min="min"
        :max="max"
        :is-date-disabled="isDateDisabled"
        :week-start="weekStart"
        :locale="localeTag"
        :time-zone="zone"
        @update:model-value="onPick"
      />
      </div>
    </div>
  </div>
</template>
