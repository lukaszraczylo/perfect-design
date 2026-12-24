import { ref } from 'vue'
import type { ComponentDoc } from '../../../docs-types'

const doc: ComponentDoc = {
  name: 'DateTimePicker',
  group: 'forms',
  subgroup: 'Date & time',
  summary: 'Button that opens a Calendar and a TimeInput to pick one instant, in a chosen time zone.',
  description:
    'Use `DateTimePicker` for one point in time (a meeting start, a publish time). Use `DatePicker` for a day, `TimeRangePicker` for a from and to pair, and `DateInput` with `type="datetime-local"` for the plain native control. ' +
    'v-model is `Date | null`, one instant. It is shown and picked in `timeZone` (prop, then ConfigProvider, then the device zone), and the zone is named under the calendar. A day picked before a time gets 00:00. The dropdown stays open until Done, Escape, an outside click or focus leaving. ' +
    'With server rendering set `timeZone`: without one (prop or ConfigProvider) the server render and hydration show UTC, and the device zone follows after mount. ' +
    'Inside a `Field` the trigger receives the label id, description and invalid state. `class` and extra attributes go to the trigger button.',
  status: 'stable',
  props: [
    { name: 'modelValue', type: 'Date | null', description: 'v-model, one instant. Invalid dates count as empty. Uncontrolled when omitted.' },
    { name: 'timeZone', type: 'string', description: 'IANA zone the date and time are shown and picked in. Default: the ConfigProvider `timeZone`, else the device zone. Unknown names are ignored.' },
    { name: 'min', type: 'Date', description: 'Earliest instant. A time before it moves up to it. Swapped with `max` when reversed.' },
    { name: 'max', type: 'Date', description: 'Latest instant.' },
    { name: 'isDateDisabled', type: '(date: Date) => boolean', description: 'Return true to disable a day.' },
    { name: 'placeholder', type: 'string', default: "'Pick a date and time'", description: 'Text shown while empty.' },
    { name: 'locale', type: 'string', description: 'BCP 47 locale for calendar names and the value. Default: the ConfigProvider locale, else the browser locale.' },
    { name: 'format', type: 'Intl.DateTimeFormatOptions', default: "{ dateStyle: 'medium', timeStyle: 'short' }", description: 'How the value is displayed; the zone is always `timeZone`. Invalid options fall back to a default format.' },
    { name: 'name', type: 'string', description: 'Form field name. Submits the instant as a UTC ISO 8601 string. A required, empty picker blocks the submit.' },
    { name: 'hour12', type: 'boolean', default: 'false', description: '12-hour time entry with AM/PM.' },
    { name: 'step', type: 'number', default: '1', description: 'Minutes moved by ArrowUp and ArrowDown on the minute segment.' },
    { name: 'touchEntry', type: "'segments' | 'native'", default: "'segments'", description: '`native` shows the platform time input on touch devices.' },
    { name: 'weekStart', type: 'number', description: 'First weekday 0 (Sunday) - 6 (Saturday). Default from the locale.' },
    { name: 'captionLayout', type: "'label' | 'dropdown'", default: "'label'", description: '`dropdown` turns the calendar heading into month and year selects.' },
    { name: 'calendarLabels', type: 'Partial<CalendarLabels>', description: 'Built-in text of the calendar.' },
    { name: 'timeInputLabels', type: 'Partial<TimeInputLabels>', description: 'Built-in text of the time input.' },
    { name: 'labels', type: 'Partial<DateTimePickerLabels>', description: 'Built-in text: `placeholder`, `clear`, `required`, `dialog`, `time`, `done`, `zone` (`{zone}` is the zone name). Also read from the ConfigProvider as `dateTimePicker.<key>`.' },
    { name: 'clearable', type: 'boolean', default: 'false', description: 'Show a clear button while a value is set.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Disables the trigger. Also inherited from a surrounding Field.' },
    { name: 'readonly', type: 'boolean', default: 'false', description: 'Shows the value; the dropdown cannot be opened.' },
    { name: 'required', type: 'boolean', default: 'false', description: 'Adds a hidden "Required" description and blocks a native submit while empty.' },
    { name: 'invalid', type: 'boolean', default: 'false', description: 'Sets `aria-invalid` and destructive styling.' },
    { name: 'size', type: "'xs' | 'sm' | 'md' | 'lg'", default: "'md'", description: 'Trigger, calendar and time input size.' },
    { name: 'variant', type: "'outline' | 'filled' | 'underline' | 'ghost'", default: "'outline'", description: 'Trigger surface.' },
    { name: 'shape', type: "'rounded' | 'pill' | 'square'", default: "'rounded'", description: 'Trigger corners.' },
    { name: 'status', type: "'default' | 'success' | 'warning' | 'error'", default: "'default'", description: 'Status colour and icon; `error` also sets `aria-invalid`.' },
    { name: 'statusLabel', type: 'string', description: 'Hidden text of the success and warning icons.' },
    { name: 'open', type: 'boolean', description: 'v-model:open. Controls the dropdown; uncontrolled when omitted.' },
    { name: 'align', type: "'start' | 'end'", default: "'start'", description: 'Which trigger edge the dropdown aligns to.' },
    { name: 'class', type: 'string | object | array', description: 'Merged last on the trigger button with tailwind-merge.' },
  ],
  emits: [
    { name: 'update:modelValue', payload: '[value: Date | null]', description: 'The day or time changed, or the value was cleared.' },
    { name: 'update:open', payload: '[open: boolean]', description: 'The dropdown asked to open or close.' },
  ],
  examples: [
    {
      title: 'Basic',
      script: 'const start = ref<Date | null>(null)',
      code: `<div class="grid min-h-120 max-w-xs content-start gap-2">
  <DateTimePicker v-model="start" aria-label="Start" />
  <p class="text-sm text-muted-foreground">{{ start ? start.toISOString() : 'No time chosen' }}</p>
</div>`,
      state: () => ({ start: ref<Date | null>(null) }),
    },
    {
      title: 'In a Field, with a zone and limits',
      description: 'The time is picked in the zone of the event, whatever the device zone is.',
      script: `const earliest = new Date('2027-01-04T08:00:00Z')
const publish = ref(null)`,
      code: `<Field class="min-h-120 max-w-xs content-start" label="Publish at" hint="From 4 January." required>
  <DateTimePicker v-model="publish" name="publish" time-zone="Europe/Warsaw" :min="earliest" clearable />
</Field>`,
      state: () => ({ earliest: new Date('2027-01-04T08:00:00Z'), publish: ref<Date | null>(null) }),
    },
    {
      title: 'Sizes, states and 12-hour entry',
      code: `<div class="grid max-w-xs gap-2">
  <DateTimePicker size="sm" aria-label="Small" />
  <DateTimePicker hour12 :step="15" aria-label="Quarter hours" />
  <DateTimePicker disabled aria-label="Disabled" />
  <DateTimePicker status="error" aria-label="Error" />
</div>`,
    },
  ],
  a11y: [
    'The trigger is a button with `aria-haspopup="dialog"`, `aria-expanded` and a name made of the label and the shown value.',
    'Focus moves to the selected or current day on open. Tab reaches the time segments and Done. Escape closes and returns focus to the trigger.',
    'The time segments are named by the visible "Time" text and stay left to right in right-to-left pages.',
    'Inside a `Field`, a failed native submit shows the browser message as the Field error.',
  ],
  related: ['DatePicker', 'TimeInput', 'TimeRangePicker', 'DateInput', 'Field'],
  requires: [
    'Throws a ContractError when the trigger has no label source: no `Field` label, `for` label, `aria-label` or `aria-labelledby`.',
    'Throws a ContractError when the `dialog` label is blank, or the `clear` label is blank while `clearable` is set.',
  ],
  llmNotes: [
    'Use `v-model` with `Date | null`; store and send the instant as ISO 8601.',
    'Set `timeZone` when the time belongs to a place (an event, a shop) and for server rendering.',
    'Use `TimeRangePicker` for a from and to pair, not two DateTimePickers.',
    'Wrap in `Field` with a label; add `clearable` for optional values.',
  ],
  replaces: ['a DatePicker and a TimeInput joined by hand'],
}
export default doc
