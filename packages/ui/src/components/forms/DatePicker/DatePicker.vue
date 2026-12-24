<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, ref, shallowRef, useAttrs, useId, watch, type HTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'
import { faXmark } from '../../../lib/icons'
import { floatingSurface, focusRing } from '../../../lib/styles'
import Icon from '../../primitives/Icon/Icon.vue'
import Calendar, { type CalendarLabels, type CalendarProps } from '../Calendar/Calendar.vue'
import { formatDateIntl, formatISODate, isDateDisabled as dayDisabled, isSameDay, type CalendarValue } from '../Calendar/dateMath'
import { dayInZone, pickerZone } from '../Calendar/zone'
import FieldStatusIcon from '../Field/FieldStatusIcon.vue'
import { useFormReset, useResetModel } from '../Field/useFormReset'
import { useShownLocale } from '../Field/useShownLocale'
import { FIELD_STATUS_PAD, normalizeShape, normalizeStatus, normalizeVariant, type FieldShape, type FieldStatus, type FieldVariant } from '../Field/field-variants'
import { useFieldControl } from '../Field/useFieldContext'
import { useConfig, useConfigLabels } from '../../layout/ConfigProvider/config'
import DatePickerEntry from './DatePickerEntry.vue'
import DatePickerIcon from './DatePickerIcon.vue'
import PickerFormInput from './PickerFormInput.vue'
import { usePickerDropdown } from './usePickerDropdown'
import { usePickerTrigger, useRequirePickerName } from './usePickerTrigger'
import { DATE_PICKER_SIZES, datePickerVariants, type DatePickerSize } from './variants'

export interface DatePickerProps {
  /** v-model: the selected day (local midnight) or null. Invalid dates count as empty. Uncontrolled when omitted. */
  modelValue?: Date | null
  /** Text shown while empty. */
  placeholder?: string
  /** IANA zone for today and for the day of a value with a time of day. Default: the ConfigProvider `timeZone`, else the device zone. */
  timeZone?: string
  /** BCP 47 locale for the calendar and the displayed value. */
  locale?: string
  /** Intl.DateTimeFormat options for the displayed value. Bad options fall back to the default. */
  format?: Intl.DateTimeFormatOptions
  /** Form field name. Adds a hidden input that submits the day as an ISO date (`2024-05-01`) with a native form. A required, empty picker blocks the submit. */
  name?: string
  min?: Date
  max?: Date
  /** Return true to disable a day. */
  isDateDisabled?: (date: Date) => boolean
  /** First weekday, 0 (Sunday) - 6 (Saturday). Default from the locale. */
  weekStart?: number
  /** Months shown side by side in the dropdown: 1, 2 or 3. */
  numberOfMonths?: CalendarProps['numberOfMonths']
  /** Adds a column with the ISO week number to the calendar. */
  weekNumbers?: boolean
  /** `dropdown` turns the calendar headings into month and year selects. */
  captionLayout?: CalendarProps['captionLayout']
  /** Built-in text of the calendar; see `Calendar` `labels`. */
  calendarLabels?: Partial<CalendarLabels>
  /** A text input that takes a typed date in the locale order (or `YYYY-MM-DD`), with a button for the calendar. The input shows a numeric date, so `format` is not used. */
  editable?: boolean
  /** Name of the calendar button while `editable`. */
  openLabel?: string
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
const props = withDefaults(defineProps<DatePickerProps>(), {
  format: () => ({ dateStyle: 'medium' }),
  open: undefined,
  variant: 'outline',
  shape: 'rounded',
  status: 'default',
  align: 'start',
  numberOfMonths: 1,
  captionLayout: 'label',
})
const emit = defineEmits<{
  'update:modelValue': [value: Date | null]
  'update:open': [value: boolean]
}>()
const bound = useResetModel(() => props.modelValue)

// Precedence: the prop, then a surrounding ConfigProvider (`datePicker.*`, `locale`, `size`), then the built-in default.
const config = useConfig()
const labels = useConfigLabels('datePicker', {
  placeholder: 'Pick a date',
  clear: 'Clear date',
  required: 'Required',
  dialog: 'Choose date',
  open: 'Open calendar',
  invalid: 'Enter a date as {format}.',
  unavailable: 'That date is not available.',
  yyyy: 'YYYY',
  mm: 'MM',
  dd: 'DD',
})
const placeholderText = computed(() => props.placeholder ?? labels.value.placeholder)
const clearText = computed(() => props.clearLabel ?? labels.value.clear)
const requiredText = computed(() => props.requiredLabel ?? labels.value.required)
const dialogText = computed(() => props.dialogLabel ?? labels.value.dialog)
const localeTag = useShownLocale(() => props.locale ?? config.value.locale)
const wantedSize = computed<DatePickerSize>(() => props.size ?? (DATE_PICKER_SIZES.includes(config.value.size as DatePickerSize) ? (config.value.size as DatePickerSize) : 'md'))

const control = useFieldControl({ invalid: () => props.invalid || props.status === 'error', disabled: () => props.disabled, required: () => props.required })
const contentId = useId()
const statusId = `${useId()}-status`
const status = computed(() => normalizeStatus(props.status))
const { valueId, requiredId, triggerAttrs } = usePickerTrigger({
  id: () => control.id.value,
  describedBy: () => [control.describedBy.value, status.value === 'success' || status.value === 'warning' ? statusId : ''].filter(Boolean).join(' ') || undefined,
  required: () => control.required.value,
})

const inner = shallowRef<Date | null | undefined>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (inner.value = v),
)
const zone = computed(() => pickerZone(props.timeZone, config.value.timeZone))
const dayOf = (v: unknown) => dayInZone(v, zone.value)
const value = computed(() => dayOf(inner.value))
const text = computed(() => (value.value ? formatDateIntl(value.value, localeTag.value, props.format) : ''))

const { rootRef, triggerRef, calendarRef, isOpen, setOpen, toggle, onKeydown, onFocusout } = usePickerDropdown({
  open: () => props.open,
  canOpen: () => !control.disabled.value && !props.readonly,
  onOpenChange: (v) => emit('update:open', v),
})
useRequirePickerName('DatePicker', () => triggerRef.value, valueId, () => ({ clearable: props.clearable, clearLabel: clearText.value, dialogLabel: dialogText.value }))

const instance = getCurrentInstance()
function commit(next: Date | null) {
  inner.value = next
  bound.sent()
  emit('update:modelValue', next)
  // A controlled parent that ignores the update keeps the old prop: show that, not our optimistic value.
  const vnodeProps = instance?.vnode.props ?? {}
  if ('modelValue' in vnodeProps || 'model-value' in vnodeProps) void nextTick(() => (inner.value = props.modelValue))
}

const initial = dayOf(props.modelValue)
useFormReset(
  rootRef,
  (target) => {
    const start = target ? dayOf(target.value) : initial
    if (isSameDay(start, value.value) || (!start && !value.value)) return
    commit(start)
  },
  bound,
)

function onPick(v: CalendarValue) {
  if (v instanceof Date) commit(v)
}

const attrs = useAttrs()
const entryRef = ref<InstanceType<typeof DatePickerEntry> | null>(null)
const entryId = useId()
const unavailable = (d: Date) => dayDisabled(d, { min: props.min, max: props.max, isDisabled: props.isDateDisabled })
// Read in the template, so attribute changes reach the input.
function inputAttrs() {
  const describedBy = (attrs['aria-describedby'] as string | undefined) ?? [control.describedBy.value, status.value === 'success' || status.value === 'warning' ? statusId : ''].filter(Boolean).join(' ')
  return { ...attrs, id: (attrs.id as string | undefined) || control.id.value || entryId, 'aria-describedby': describedBy || undefined }
}
function onSelect() {
  entryRef.value?.reset()
  setOpen(false, true)
}

function clear() {
  commit(null)
  setOpen(false)
  void nextTick(() => triggerRef.value?.focus())
}

const showClear = computed(() => props.clearable && !!value.value && !control.disabled.value && !props.readonly)

const triggerClasses = computed(() =>
  cn(
    datePickerVariants({
      size: DATE_PICKER_SIZES.includes(wantedSize.value) ? wantedSize.value : 'md',
      variant: normalizeVariant(props.variant),
      shape: normalizeShape(props.shape),
      status: status.value,
    }),
    showClear.value ? 'pe-16' : status.value !== 'default' && FIELD_STATUS_PAD,
    props.class,
  ),
)
const entryPad = computed(() => {
  const extra = Number(showClear.value) + Number(status.value !== 'default')
  return extra === 2 ? 'pe-22' : extra ? 'pe-16' : 'pe-10'
})
const contentClasses = computed(() => cn(floatingSurface, 'absolute top-full mt-1 w-full min-w-69 p-3 sm:w-max', props.align === 'end' ? 'end-0' : 'start-0'))
const CLEAR =
  'absolute end-9 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:text-foreground motion-reduce:transition-none ' +
  focusRing
</script>

<template>
  <div
    ref="rootRef"
    data-slot="date-picker"
    class="relative w-full"
    :data-state="isOpen ? 'open' : 'closed'"
    @keydown="onKeydown"
    @focusout="onFocusout"
  >
    <DatePickerEntry
      v-if="editable"
      ref="entryRef"
      :value="value"
      :locale="localeTag"
      :placeholder="props.placeholder"
      :part-names="{ year: labels.yyyy, month: labels.mm, day: labels.dd }"
      :invalid-text="labels.invalid"
      :unavailable-text="labels.unavailable"
      :open-label="openLabel ?? labels.open"
      :unavailable="unavailable"
      :input-attrs="inputAttrs()"
      :input-class="cn(triggerClasses, entryPad)"
      :input-ref="(el) => (triggerRef = el as HTMLElement | null)"
      :disabled="control.disabled.value"
      :readonly="!!readonly"
      :required="control.required.value"
      :invalid="control.invalid.value"
      :open="isOpen"
      :content-id="contentId"
      @commit="commit"
      @open="setOpen(true)"
      @toggle="toggle"
    >
      <!-- The calendar button takes the inline end, so the status icon and the clear button move in. -->
      <FieldStatusIcon :status="status" :id="statusId" :label="statusLabel" class="end-9" />
      <button v-if="showClear" type="button" data-slot="date-picker-clear" :aria-label="clearText" :class="cn(CLEAR, status !== 'default' && 'end-14')" @click="clear">
        <Icon :icon="faXmark" size="sm" />
      </button>
    </DatePickerEntry>
    <button
      v-else
      ref="triggerRef"
      type="button"
      data-slot="date-picker-trigger"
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
      <span :id="valueId" data-slot="date-picker-value" class="min-w-0 truncate">{{ text || placeholderText }}</span>
      <DatePickerIcon />
    </button>
    <FieldStatusIcon v-if="!editable" :status="status" :id="statusId" :label="statusLabel" />
    <span v-if="!editable && control.required.value" :id="requiredId" data-slot="date-picker-required" class="sr-only">{{ requiredText }}</span>
    <button
      v-if="!editable && showClear"
      type="button"
      data-slot="date-picker-clear"
      :aria-label="clearText"
      :class="CLEAR"
      @click="clear"
    >
      <Icon :icon="faXmark" size="sm" />
    </button>
    <PickerFormInput
      v-if="name || control.required.value"
      :name="name"
      :value="value ? formatISODate(value) : ''"
      :required="control.required.value"
      :disabled="control.disabled.value"
      @invalid="triggerRef?.focus()"
    />
    <div v-if="isOpen" :id="contentId" role="dialog" data-slot="date-picker-content" :aria-label="dialogText" :class="contentClasses">
      <Calendar
        ref="calendarRef"
        variant="ghost"
        mode="single"
        :size="wantedSize"
        :model-value="value"
        :min="min"
        :max="max"
        :is-date-disabled="isDateDisabled"
        :week-start="weekStart"
        :number-of-months="numberOfMonths"
        :week-numbers="weekNumbers"
        :caption-layout="captionLayout"
        :labels="calendarLabels"
        :locale="localeTag"
        :time-zone="zone"
        @update:model-value="onPick"
        @select="onSelect"
      />
    </div>
  </div>
</template>
