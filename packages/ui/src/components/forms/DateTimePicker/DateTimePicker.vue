<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, ref, shallowRef, useId, watch, type HTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'
import { faXmark } from '../../../lib/icons'
import { floatingSurface, focusRing } from '../../../lib/styles'
import Button from '../../primitives/Button/Button.vue'
import Icon from '../../primitives/Icon/Icon.vue'
import Calendar, { type CalendarLabels, type CalendarProps } from '../Calendar/Calendar.vue'
import { formatDateIntl, formatISODate, isValidDate, safeDateTimeFormat, type CalendarValue } from '../Calendar/dateMath'
import { pickerZone } from '../Calendar/zone'
import DatePickerIcon from '../DatePicker/DatePickerIcon.vue'
import PickerFormInput from '../DatePicker/PickerFormInput.vue'
import { usePickerDropdown } from '../DatePicker/usePickerDropdown'
import { usePickerTrigger, useRequirePickerName } from '../DatePicker/usePickerTrigger'
import { DATE_PICKER_SIZES, datePickerVariants, type DatePickerSize } from '../DatePicker/variants'
import { FIELD_STATUS_PAD, normalizeShape, normalizeStatus, normalizeVariant, type FieldShape, type FieldStatus, type FieldVariant } from '../Field/field-variants'
import FieldIsolate from '../Field/FieldIsolate'
import FieldStatusIcon from '../Field/FieldStatusIcon.vue'
import { useFieldControl } from '../Field/useFieldContext'
import { useFormReset, useResetModel } from '../Field/useFormReset'
import { useShownLocale } from '../Field/useShownLocale'
import { useConfig, useConfigLabels } from '../../layout/ConfigProvider/config'
import TimeInput, { type TimeInputLabels } from '../TimeInput/TimeInput.vue'
import { formatTimeInput, parseTimeInput } from '../TimeInput/time'
import { wallParts, zonedToInstant } from '../TimeRangePicker/timeRange'

/** Built-in text. Each also reads the ConfigProvider label `dateTimePicker.<key>`. */
export interface DateTimePickerLabels {
  placeholder: string
  clear: string
  required: string
  dialog: string
  time: string
  done: string
  /** `{zone}` is replaced with the zone name. */
  zone: string
}

export interface DateTimePickerProps {
  /** v-model: one instant, or null. Invalid dates count as empty. Uncontrolled when omitted. */
  modelValue?: Date | null
  /** IANA zone the date and time are shown and picked in. Default: the ConfigProvider `timeZone`, else the device zone. */
  timeZone?: string
  /** Earliest instant. Swapped with `max` when reversed. */
  min?: Date
  /** Latest instant. */
  max?: Date
  /** Return true to disable a day. */
  isDateDisabled?: (date: Date) => boolean
  placeholder?: string
  /** BCP 47 locale for the calendar and the displayed value. */
  locale?: string
  /** Intl.DateTimeFormat options of the displayed value; the zone is always `timeZone`. */
  format?: Intl.DateTimeFormatOptions
  /** Form field name. Submits the instant as a UTC ISO 8601 string. */
  name?: string
  /** 12-hour time entry with AM/PM. */
  hour12?: boolean
  /** Minutes moved by ArrowUp/ArrowDown on the minute segment. */
  step?: number
  /** `native` shows the platform time input on touch devices. */
  touchEntry?: 'segments' | 'native'
  /** First weekday, 0 (Sunday) - 6 (Saturday). Default from the locale. */
  weekStart?: number
  captionLayout?: CalendarProps['captionLayout']
  calendarLabels?: Partial<CalendarLabels>
  timeInputLabels?: Partial<TimeInputLabels>
  /** Built-in text. */
  labels?: Partial<DateTimePickerLabels>
  clearable?: boolean
  disabled?: boolean
  readonly?: boolean
  required?: boolean
  invalid?: boolean
  size?: DatePickerSize
  variant?: FieldVariant
  shape?: FieldShape
  status?: FieldStatus
  /** Hidden text of the success and warning icons. */
  statusLabel?: string
  /** Controlled open state (v-model:open). */
  open?: boolean
  align?: 'start' | 'end'
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<DateTimePickerProps>(), {
  format: () => ({ dateStyle: 'medium', timeStyle: 'short' }),
  step: 1,
  captionLayout: 'label',
  variant: 'outline',
  shape: 'rounded',
  status: 'default',
  align: 'start',
  open: undefined,
})
const emit = defineEmits<{
  'update:modelValue': [value: Date | null]
  'update:open': [value: boolean]
}>()
const bound = useResetModel(() => props.modelValue)

const config = useConfig()
const provided = useConfigLabels('dateTimePicker', {
  placeholder: 'Pick a date and time',
  clear: 'Clear date and time',
  required: 'Required',
  dialog: 'Choose date and time',
  time: 'Time',
  done: 'Done',
  zone: 'Times are in {zone}',
})
const text = computed<DateTimePickerLabels>(() => ({ ...provided.value, ...props.labels }))
const localeTag = useShownLocale(() => props.locale ?? config.value.locale)
const zone = computed(() => pickerZone(props.timeZone, config.value.timeZone) ?? new Intl.DateTimeFormat().resolvedOptions().timeZone)
const wantedSize = computed<DatePickerSize>(() => {
  const size = (props.size ?? config.value.size) as DatePickerSize
  return DATE_PICKER_SIZES.includes(size) ? size : 'md'
})

const control = useFieldControl({ invalid: () => props.invalid || props.status === 'error', disabled: () => props.disabled, required: () => props.required })
const contentId = useId()
const timeId = useId()
const statusId = `${useId()}-status`
const status = computed(() => normalizeStatus(props.status))
const { valueId, requiredId, triggerAttrs } = usePickerTrigger({
  id: () => control.id.value,
  describedBy: () => [control.describedBy.value, status.value === 'success' || status.value === 'warning' ? statusId : ''].filter(Boolean).join(' ') || undefined,
  required: () => control.required.value,
})

const instantOf = (v: unknown) => (isValidDate(v) ? v.getTime() : null)
const inner = shallowRef<unknown>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (inner.value = v),
)
const value = computed(() => instantOf(inner.value))

const bounds = computed(() => {
  const min = instantOf(props.min)
  const max = instantOf(props.max)
  return min !== null && max !== null && min > max ? { min: max, max: min } : { min, max }
})
const clamp = (ms: number) => Math.min(Math.max(ms, bounds.value.min ?? ms), bounds.value.max ?? ms)

/** Calendar day (a local-midnight Date) and `HH:mm` of an instant in the zone. */
function wall(ms: number) {
  const p = wallParts(ms, zone.value)
  const day = new Date(2000, 0, 1)
  day.setFullYear(p.year, p.month - 1, p.day)
  day.setHours(0, 0, 0, 0)
  return { day, time: formatTimeInput(p.hour, p.minute) }
}
const shown = computed(() => (value.value === null ? null : wall(value.value)))
const minWall = computed(() => (bounds.value.min === null ? null : wall(bounds.value.min)))
const maxWall = computed(() => (bounds.value.max === null ? null : wall(bounds.value.max)))
/** A time typed before a day is chosen. */
const draftTime = ref<string | null>(null)
const time = computed(() => shown.value?.time ?? draftTime.value)
const onDay = (limit: { day: Date; time: string } | null) => (limit && shown.value && formatISODate(limit.day) === formatISODate(shown.value.day) ? limit.time : undefined)

const display = computed(() => {
  if (value.value === null) return ''
  return formatDateIntl(new Date(value.value), localeTag.value, { ...props.format, timeZone: zone.value })
})
// The offset tells apart the two instants of a repeated hour, so the zone name alone is enough here.
const zoneNote = computed(() => text.value.zone.replace('{zone}', () => safeDateTimeFormat(localeTag.value, { timeZone: zone.value }).resolvedOptions().timeZone))

const { rootRef, triggerRef, calendarRef, isOpen, setOpen, toggle, onKeydown, onFocusout } = usePickerDropdown({
  open: () => props.open,
  canOpen: () => !control.disabled.value && !props.readonly,
  onOpenChange: (v) => emit('update:open', v),
})
useRequirePickerName('DateTimePicker', () => triggerRef.value, valueId, () => ({ clearable: props.clearable, clearLabel: text.value.clear, dialogLabel: text.value.dialog }))

const instance = getCurrentInstance()
function commit(ms: number | null) {
  const next = ms === null ? null : new Date(ms)
  inner.value = next
  bound.sent()
  emit('update:modelValue', next)
  // A controlled parent that ignores the update keeps the old prop: show that, not our optimistic value.
  const vnodeProps = instance?.vnode.props ?? {}
  if ('modelValue' in vnodeProps || 'model-value' in vnodeProps) void nextTick(() => (inner.value = props.modelValue))
}

function set(day: Date, hhmm: string) {
  const t = parseTimeInput(hhmm)
  if (!t) return
  const next = clamp(zonedToInstant(day.getFullYear(), day.getMonth() + 1, day.getDate(), t.hour, t.minute, zone.value))
  draftTime.value = null
  if (next !== value.value) commit(next)
}
function onPick(v: CalendarValue) {
  if (v instanceof Date) set(v, time.value ?? '00:00')
}
function onTime(next: string | null) {
  if (!next) draftTime.value = null
  else if (shown.value) set(shown.value.day, next)
  else draftTime.value = next
}

const initial = instantOf(props.modelValue)
useFormReset(
  rootRef,
  (target) => {
    const start = target ? instantOf(target.value) : initial
    draftTime.value = null
    if (start !== value.value) commit(start)
  },
  bound,
)

function clear() {
  draftTime.value = null
  commit(null)
  setOpen(false)
  void nextTick(() => triggerRef.value?.focus())
}
const showClear = computed(() => props.clearable && value.value !== null && !control.disabled.value && !props.readonly)

const triggerClasses = computed(() =>
  cn(
    datePickerVariants({ size: wantedSize.value, variant: normalizeVariant(props.variant), shape: normalizeShape(props.shape), status: status.value }),
    showClear.value ? 'pe-16' : status.value !== 'default' && FIELD_STATUS_PAD,
    props.class,
  ),
)
const contentClasses = computed(() => cn(floatingSurface, 'absolute top-full mt-1 flex w-full min-w-69 flex-col gap-3 p-3 sm:w-max', props.align === 'end' ? 'end-0' : 'start-0'))
const CLEAR =
  'absolute end-9 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:text-foreground motion-reduce:transition-none ' +
  focusRing
</script>

<template>
  <div ref="rootRef" data-slot="date-time-picker" class="relative w-full" :data-align="align === 'end' ? 'end' : 'start'" :data-state="isOpen ? 'open' : 'closed'" @keydown="onKeydown" @focusout="onFocusout">
    <button
      ref="triggerRef"
      type="button"
      data-slot="date-time-picker-trigger"
      aria-haspopup="dialog"
      :class="triggerClasses"
      :disabled="control.disabled.value"
      :data-placeholder="display ? undefined : ''"
      :data-readonly="readonly || undefined"
      :aria-expanded="isOpen ? 'true' : 'false'"
      :aria-controls="isOpen ? contentId : undefined"
      :aria-invalid="control.invalid.value ? 'true' : undefined"
      v-bind="triggerAttrs()"
      @click="toggle"
      @keydown.down.prevent="setOpen(true)"
    >
      <span :id="valueId" data-slot="date-time-picker-value" class="min-w-0 truncate tabular-nums">{{ display || (placeholder ?? text.placeholder) }}</span>
      <DatePickerIcon />
    </button>
    <FieldStatusIcon :status="status" :id="statusId" :label="statusLabel" />
    <span v-if="control.required.value" :id="requiredId" data-slot="date-time-picker-required" class="sr-only">{{ text.required }}</span>
    <button v-if="showClear" type="button" data-slot="date-time-picker-clear" :aria-label="text.clear" :class="CLEAR" @click="clear">
      <Icon :icon="faXmark" size="sm" />
    </button>
    <PickerFormInput
      v-if="name || control.required.value"
      :name="name"
      :value="value === null ? '' : new Date(value).toISOString()"
      :required="control.required.value"
      :disabled="control.disabled.value"
      @invalid="triggerRef?.focus()"
    />
    <div v-if="isOpen" :id="contentId" role="dialog" data-slot="date-time-picker-content" :aria-label="text.dialog" :class="contentClasses">
      <!-- The controls inside are parts of this one field, so they must not take its id or error. -->
      <FieldIsolate>
        <Calendar
          ref="calendarRef"
          variant="ghost"
          mode="single"
          :size="wantedSize"
          :model-value="shown?.day ?? null"
          :min="minWall?.day"
          :max="maxWall?.day"
          :time-zone="zone"
          :is-date-disabled="isDateDisabled"
          :week-start="weekStart"
          :caption-layout="captionLayout"
          :labels="calendarLabels"
          :locale="localeTag"
          @update:model-value="onPick"
        />
        <div data-slot="date-time-picker-time" class="flex flex-wrap items-center gap-2 border-t pt-3">
          <span :id="timeId" class="text-sm font-medium">{{ text.time }}</span>
          <TimeInput
            :aria-labelledby="timeId"
            :model-value="time"
            :min="onDay(minWall)"
            :max="onDay(maxWall)"
            :hour12="hour12"
            :step="step"
            :touch-entry="touchEntry"
            :labels="timeInputLabels"
            :size="wantedSize"
            @update:model-value="onTime"
          />
          <Button size="sm" variant="outline" class="ms-auto" data-slot="date-time-picker-done" @click="setOpen(false, true)">{{ text.done }}</Button>
        </div>
      </FieldIsolate>
      <p data-slot="date-time-picker-zone" class="text-sm text-muted-foreground">{{ zoneNote }}</p>
    </div>
  </div>
</template>
