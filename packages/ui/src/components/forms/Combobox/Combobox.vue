<script setup lang="ts" generic="V extends string | number = string">
import { computed, nextTick, onMounted, ref, useAttrs, useId, watch, type HTMLAttributes } from 'vue'
import {
  ComboboxAnchor,
  ComboboxCancel,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxLabel,
  ComboboxPortal,
  ComboboxRoot,
  ComboboxTrigger,
  ComboboxViewport,
  useFilter,
} from 'reka-ui'
import { faCheck, faChevronDown, faXmark } from '../../../lib/icons'
import { cn } from '../../../lib/cn'
import { useRequireAccessibleName } from '../../../lib/contract'
import { floatingSurface } from '../../../lib/styles'
import { fillTemplate, mergeLabels, pluralText } from '../../../lib/plural'
import { CREATE_VALUE, creatableText, forcedHighlighted } from './forced'
import Icon from '../../primitives/Icon/Icon.vue'
import { useConfig, useConfigLabels } from '../../layout/ConfigProvider/config'
import { useFieldControl } from '../Field/useFieldContext'
import FieldStatusIcon from '../Field/FieldStatusIcon.vue'
import { normalizeFieldSize, normalizeShape, normalizeStatus, normalizeVariant, type FieldShape, type FieldStatus, type FieldVariant } from '../Field/field-variants'
import { comboboxVariants } from './variants'
import { checkOptionValues } from '../CheckboxCard/contract-helpers'
import { useNativeValidation } from '../Field/useNativeValidation'
import { contractValues, flattenOptions, groupOptions, limitGroups, normalizeLimit, PassThrough, type EmptyValue, type OptionGroup } from './options'
import { useInheritedDirection } from '../../../lib/use-direction'
import { useFormReset, useResetModel, type ResetTarget } from '../Field/useFormReset'
import { useComboboxSearch } from './useComboboxSearch'
import { useOpenOnFocus } from './useOpenOnFocus'

export interface ComboboxOption<V extends string | number = string> {
  value: V
  label: string
  disabled?: boolean
  /** Group heading for a flat list. Options with the same `group` are gathered under one heading. */
  group?: string
}

export type ComboboxOptionGroup<V extends string | number = string> = OptionGroup<ComboboxOption<V>>

export interface ComboboxLabels {
  clearSelection: string
  toggleOptions: string
  empty: string
  loading: string
  loadError: string
  create: string
  moreOptions: string
  moreOptionsZero?: string
  moreOptionsOne?: string
  moreOptionsTwo?: string
  moreOptionsFew?: string
  moreOptionsMany?: string
}

export interface ComboboxProps<V extends string | number = string> {
  /** Selected option value. Omit for uncontrolled use. `''`/null means nothing selected. */
  modelValue?: V | null
  /** Initial value when uncontrolled. */
  defaultValue?: V
  /** Options, flat (with an optional `group` each) or as `{ label, options }` groups. */
  options?: Array<ComboboxOption<V> | ComboboxOptionGroup<V>>
  placeholder?: string
  /** Text shown when no option matches the typed filter (or `options` is empty). Use the `empty` slot for rich content. */
  emptyText?: string
  /** Show a clear button while a value is selected. */
  clearable?: boolean
  disabled?: boolean
  required?: boolean
  /** Marks the input invalid (aria-invalid) and applies destructive styling. */
  invalid?: boolean
  size?: 'xs' | 'sm' | 'md' | 'lg'
  /** Surface treatment of the input: `outline` (default), `filled`, `underline` or `ghost`. */
  variant?: FieldVariant
  /** Corner shape: `rounded` (default), `pill` or `square`. */
  shape?: FieldShape
  /** Validation status shown with an icon as well as colour. `error` also sets `aria-invalid`. */
  status?: FieldStatus
  /** Form field name. */
  name?: string
  /** Controlled open state (`v-model:open`). */
  open?: boolean
  id?: string
  /** Offer a "Create" row for typed text that no option has as its label; it emits `create`. */
  creatable?: boolean
  /** Server search: show the options as given, without the built-in filter. Pair it with `update:searchTerm`. */
  ignoreFilter?: boolean
  /** Show the loading text in place of the empty text. */
  loading?: boolean
  /** Text shown while `loading`. */
  loadingText?: string
  /** Show the load error text in place of the empty text. */
  loadError?: boolean
  /** Text shown with `loadError`. */
  loadErrorText?: string
  /** Render at most this many matching options, with a note that counts the rest. Unset renders all. */
  limit?: number
  /** Built-in text. Wins over `ConfigProvider` labels and the English defaults. */
  labels?: Partial<ComboboxLabels>
  /** Reading direction. Defaults to the `ConfigProvider`, then the page. */
  dir?: 'ltr' | 'rtl'
  /** Merged onto the root element (width/layout). Other attributes go to the `<input>`. */
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<ComboboxProps<V>>(), {
  modelValue: undefined,
  defaultValue: undefined,
  options: () => [],
  open: undefined,
  loading: undefined,
  loadError: undefined,
  limit: undefined,
  size: 'md',
  variant: 'outline',
  shape: 'rounded',
  status: 'default',
})
const configured = useConfigLabels('combobox', { clearSelection: 'Clear selection', toggleOptions: 'Toggle options', empty: 'No results', loading: 'Loading options', loadError: 'Could not load options', create: 'Create "{value}"', moreOptions: '{count} more options not shown', moreOptionsOne: '{count} more option not shown' }, ['moreOptions'])
const labels = computed(() => mergeLabels(configured.value, props.labels as Record<string, string> | undefined, ['moreOptions']))
const config = useConfig()
const emptyMessage = computed(() => props.emptyText ?? labels.value.empty)
const emit = defineEmits<{
  /** A cleared numeric Combobox emits `null`, a text one `''`. */
  'update:modelValue': [value: V | EmptyValue<V>]
  'update:open': [value: boolean]
  /** The typed search. `''` when a selection or a close clears it. */
  'update:searchTerm': [term: string]
  /** The "Create" row was chosen; add the option and set the model. */
  create: [text: string]
}>()

const status = computed(() => normalizeStatus(props.status))
const control = useFieldControl({ invalid: () => props.invalid || status.value === 'error', disabled: () => props.disabled, required: () => props.required })

const input = ref<{ $el: HTMLElement } | null>(null)
useRequireAccessibleName('Combobox', () => input.value?.$el, 'Wrap it in `Field` with a `label`, wrap it in a `<label>`, or set `aria-label` / `aria-labelledby`. A placeholder is not a name.')
const groups = computed(() => groupOptions<ComboboxOption<V>>(props.options))
const flat = computed(() => groups.value.flatMap((g) => g.options))
onMounted(() => checkOptionValues('Combobox', 'option', contractValues(props.options)))

const inputEl = computed(() => input.value?.$el as HTMLInputElement | undefined)
useNativeValidation(inputEl)
const openOnFocus = useOpenOnFocus(() => inputEl.value)

const search = useComboboxSearch({
  modelValue: () => props.modelValue,
  defaultValue: () => props.defaultValue,
  labelFor: (value) => flat.value.find((o) => o.value === value)?.label,
  remember: () => !!props.ignoreFilter,
  emit: (term) => emit('update:searchTerm', term),
})

// A capped list filters here: reka only filters the options it has rendered.
const cap = computed(() => normalizeLimit(props.limit))
const { contains } = useFilter({ sensitivity: 'base' })
const matches = computed(() => {
  const term = search.query.value
  if ((cap.value === undefined && !props.creatable) || props.ignoreFilter || !term) return groups.value
  return groups.value.map((g) => ({ ...g, options: g.options.filter((o) => contains(o.label, term)) })).filter((g) => g.options.length > 0)
})
const shown = computed(() => limitGroups(matches.value, cap.value))
const count = (list: { options: unknown[] }[]) => list.reduce((n, g) => n + g.options.length, 0)
const hidden = computed(() => count(matches.value) - count(shown.value))

const attrs = useAttrs()
const statusId = `combobox-status-${useId()}`
const hasStatusText = computed(() => status.value === 'success' || status.value === 'warning')
// Field description, author `aria-describedby` and the hidden success / warning text.
const describedBy = computed(() => [attrs['aria-describedby'], control.describedBy.value, hasStatusText.value ? statusId : undefined].filter(Boolean).join(' ') || undefined)
const inputClasses = computed(() =>
  comboboxVariants({
    size: normalizeFieldSize(props.size),
    variant: normalizeVariant(props.variant),
    shape: normalizeShape(props.shape),
    status: status.value,
    pad: props.clearable ? (status.value === 'default' ? 'clearable' : 'clearable-status') : status.value === 'default' ? 'plain' : 'status',
  }),
)
// The status icon sits left of the toggle (and clear) button; touch pointers have larger buttons.
const statusIconClass = computed(() => (props.clearable ? 'end-16 pointer-coarse:end-24' : 'end-10 pointer-coarse:end-12'))

// reka reads the open state from here, so choosing "Create" can close the list.
const openState = ref(props.open)
watch(
  () => props.open,
  (open) => (openState.value = open),
)
const createText = computed(() =>
  props.creatable && !props.loading ? creatableText(search.query.value, flattenOptions<ComboboxOption<V>>(props.options).map((o) => o?.label)) : '',
)
function onCreate(event: Event) {
  event.preventDefault()
  const text = createText.value
  onOpen(false)
  search.text.value = search.displayValue(search.selected.value)
  emit('create', text)
}

const dir = useInheritedDirection(() => props.dir)
const numeric = computed(() => typeof props.modelValue === 'number' || typeof props.defaultValue === 'number' || flat.value.some((o) => typeof o.value === 'number'))
const empty = () => (numeric.value ? null : '')
// Uncontrolled, reka takes the value from here, so that a form reset can put it back.
const rekaValue = computed(() => (props.modelValue === undefined ? search.inner.value : props.modelValue))

const bound = useResetModel(() => props.modelValue)
function change(value: string | number | null) {
  search.select(value)
  bound.sent()
  emit('update:modelValue', value as V | EmptyValue<V>)
}
function onUpdate(v: unknown) {
  change(v == null ? empty() : typeof v === 'number' ? v : String(v))
}

const initial = props.modelValue ?? props.defaultValue
useFormReset(
  inputEl,
  async (target: ResetTarget) => {
    const start = ((target ? target.value : initial) ?? empty()) as string | number | null
    if ((search.selected.value ?? empty()) !== start) change(start)
    else search.reset()
    await nextTick()
    // The native reset rewrote the text box.
    search.text.value = search.displayValue(search.selected.value)
    if (inputEl.value) inputEl.value.value = search.text.value
  },
  bound,
)
function onOpen(open: boolean) {
  // A controlled `open` stays with the parent until it answers.
  openState.value = props.open ?? open
  if (!open) search.reset()
  emit('update:open', open)
}
</script>

<template>
  <ComboboxRoot
    data-slot="combobox"
    :class="cn('relative w-full', props.class)"
    :dir="dir"
    :model-value="rekaValue"
    :default-value="defaultValue"
    :open="openState"
    :disabled="control.disabled.value"
    :name="name"
    :open-on-focus="openOnFocus"
    :ignore-filter="ignoreFilter || creatable || cap !== undefined"
    open-on-click
    reset-model-value-on-clear
    @update:model-value="onUpdate"
    @update:open="onOpen"
    v-slot="{ modelValue: current }"
  >
    <ComboboxAnchor data-slot="combobox-anchor" class="relative">
      <ComboboxInput
        ref="input"
        data-slot="combobox-input"
        :id="props.id ?? control.id.value"
        :placeholder="placeholder"
        :display-value="search.displayValue"
        :model-value="search.text.value"
        @update:model-value="(v: string) => (search.text.value = v)"
        @input="search.type"
        :disabled="control.disabled.value"
        :required="control.required.value || undefined"
        :aria-invalid="control.invalid.value ? 'true' : undefined"
        v-bind="$attrs"
        :aria-describedby="describedBy"
        :class="inputClasses"
      />
      <FieldStatusIcon :status="status" :id="statusId" :class="statusIconClass" />
      <div class="absolute inset-y-0 end-2 flex items-center gap-1">
        <ComboboxCancel
          v-if="clearable && current != null && current !== '' && !control.disabled.value"
          data-slot="combobox-clear"
          :aria-label="labels.clearSelection"
          class="inline-flex size-6 items-center justify-center rounded-sm text-muted-foreground focus-visible:outline-hidden hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 pointer-coarse:size-9"
        >
          <Icon :icon="faXmark" size="sm" />
        </ComboboxCancel>
        <ComboboxTrigger
          data-slot="combobox-trigger"
          :aria-label="labels.toggleOptions"
          class="inline-flex size-6 items-center justify-center rounded-sm text-muted-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-50 pointer-coarse:size-9"
        >
          <Icon :icon="faChevronDown" size="sm" />
        </ComboboxTrigger>
      </div>
    </ComboboxAnchor>
    <ComboboxPortal>
      <ComboboxContent
        data-slot="combobox-content"
        :dir="dir"
        position="popper"
        :side-offset="4"
        :class="
          cn(
            floatingSurface,
            'max-h-(--reka-combobox-content-available-height) max-w-(--reka-combobox-content-available-width) w-(--reka-combobox-trigger-width) origin-(--reka-combobox-content-transform-origin) overflow-hidden',
            'data-[state=open]:animate-ds-pop-in data-[state=closed]:animate-ds-pop-out',
          )
        "
      >
        <ComboboxViewport class="max-h-72 overflow-y-auto p-1">
          <div v-if="loading !== undefined || loadError !== undefined" data-slot="combobox-status" role="status">
            <p v-if="loading" data-slot="combobox-loading" class="px-2 py-1.5 text-sm text-muted-foreground">{{ loadingText ?? labels.loading }}</p>
            <p v-else-if="loadError" data-slot="combobox-load-error" class="px-2 py-1.5 text-sm text-destructive">{{ loadErrorText ?? labels.loadError }}</p>
          </div>
          <ComboboxEmpty v-if="!loading && !loadError" data-slot="combobox-empty" role="status" aria-live="polite" class="px-2 py-1.5 text-sm text-muted-foreground">
            <slot name="empty">{{ emptyMessage }}</slot>
          </ComboboxEmpty>
          <template v-for="(g, gi) in shown" :key="`g${gi}`">
            <component :is="g.label ? ComboboxGroup : PassThrough" :data-slot="g.label ? 'combobox-group' : undefined" :class="g.label ? 'py-1' : undefined">
              <ComboboxLabel v-if="g.label" data-slot="combobox-group-label" class="px-2 py-1 text-xs font-medium text-muted-foreground">{{ g.label }}</ComboboxLabel>
              <ComboboxItem
                v-for="o in g.options"
                :key="o.value"
                data-slot="combobox-item"
                :value="o.value"
                :text-value="o.label"
                :disabled="o.disabled"
                :class="['relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 ps-2 pe-8 text-sm focus-visible:outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground pointer-coarse:min-h-11', forcedHighlighted]"
              >
                <slot name="option" :option="o">{{ o.label }}</slot>
                <ComboboxItemIndicator class="absolute end-2 flex size-3.5 items-center justify-center">
                  <Icon :icon="faCheck" size="sm" />
                </ComboboxItemIndicator>
              </ComboboxItem>
            </component>
          </template>
          <ComboboxItem
            v-if="createText"
            data-slot="combobox-create"
            :value="CREATE_VALUE"
            :text-value="createText"
            :class="['flex w-full cursor-default items-center rounded-sm px-2 py-1.5 text-sm break-all focus-visible:outline-hidden select-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground pointer-coarse:min-h-11', forcedHighlighted]"
            @select="onCreate"
          >{{ fillTemplate(labels.create, { value: createText }) }}</ComboboxItem>
          <p v-if="hidden" data-slot="combobox-more" class="px-2 py-1.5 text-xs text-muted-foreground">{{ pluralText(labels, 'moreOptions', hidden, config.locale) }}</p>
        </ComboboxViewport>
      </ComboboxContent>
    </ComboboxPortal>
  </ComboboxRoot>
</template>
