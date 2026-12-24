<script setup lang="ts" generic="V extends string | number = string">
import { computed, h, nextTick, onBeforeUnmount, onMounted, ref, useAttrs, useId, watch, shallowRef, type FunctionalComponent, type HTMLAttributes } from 'vue'
import { PopoverAnchor, PopoverContent, PopoverPortal, PopoverRoot } from 'reka-ui'
import { cn } from '../../../lib/cn'
import { violation } from '../../../lib/contract'
import { floatingSurface } from '../../../lib/styles'
import { faCheck, faChevronDown, faMagnifyingGlass, faXmark } from '../../../lib/icons'
import { CREATE_VALUE, creatableText, forcedActive } from '../Combobox/forced'
import Icon from '../../primitives/Icon/Icon.vue'
import { checkOptionValues } from '../CheckboxCard/contract-helpers'
import { mergeLabels, fillTemplate, pluralText } from '../../../lib/plural'
import { useConfig, useConfigLabels, useConfigText } from '../../layout/ConfigProvider/config'
import { contractValues, groupOptions, isOptionValue, limitGroups, normalizeLimit, PassThrough, type OptionGroup } from '../Combobox/options'
import { useInheritedDirection } from '../../../lib/use-direction'
import { useFormReset, useResetModel, type ResetTarget } from '../Field/useFormReset'
import { useNativeValidation } from '../Field/useNativeValidation'
import { formatLabel } from '../Field/format-label'
import { useControllable } from '../CheckboxCard/use-controllable'
import { useFieldControl } from '../Field/useFieldContext'
import FieldStatusIcon from '../Field/FieldStatusIcon.vue'
import { normalizeFieldSize, normalizeShape, normalizeStatus, normalizeVariant, type FieldShape, type FieldStatus, type FieldVariant } from '../Field/field-variants'
import { multiSelectTriggerVariants } from './variants'

export interface MultiSelectOption<V extends string | number = string> {
  value: V
  label: string
  disabled?: boolean
  /** Group heading for a flat list. Options with the same `group` are gathered under one heading. */
  group?: string
}

export type MultiSelectOptionGroup<V extends string | number = string> = OptionGroup<MultiSelectOption<V>>

export interface MultiSelectLabels {
  more: string
  clearSelection: string
  selectAll: string
  clear: string
  options: string
  selected: string
  loading: string
  loadError: string
  create: string
  available: string
  availableZero?: string
  availableOne?: string
  availableTwo?: string
  availableFew?: string
  availableMany?: string
  moreOptions: string
  moreOptionsZero?: string
  moreOptionsOne?: string
  moreOptionsTwo?: string
  moreOptionsFew?: string
  moreOptionsMany?: string
}

export interface MultiSelectProps<V extends string | number = string> {
  /** Selected values (v-model). Omit for uncontrolled use. */
  modelValue?: V[]
  /** Initial selection when uncontrolled. */
  defaultValue?: V[]
  /** Open state (v-model:open). Omit for uncontrolled use. */
  open?: boolean
  /** Options, flat (with an optional `group` each) or as `{ label, options }` groups. */
  options?: Array<MultiSelectOption<V> | MultiSelectOptionGroup<V>>
  placeholder?: string
  /** Show the search box. When false, typing jumps to the first option starting with the typed text. */
  searchable?: boolean
  searchPlaceholder?: string
  /** Text shown when no option matches (or there are no options). */
  emptyText?: string
  /** Maximum number of selected values. Non-positive / non-numeric values mean unlimited. Hides "Select all". */
  max?: number
  /** Chips shown in the trigger before collapsing the rest into "+N more". */
  maxVisible?: number
  /** Show the select-all / clear actions. */
  actions?: boolean
  /** Show a clear button in the trigger when something is selected. */
  clearable?: boolean
  size?: 'xs' | 'sm' | 'md' | 'lg'
  /** Surface treatment of the trigger: `outline` (default), `filled`, `underline` or `ghost`. */
  variant?: FieldVariant
  /** Corner shape: `rounded` (default), `pill` or `square`. */
  shape?: FieldShape
  /** Validation status shown with an icon as well as colour. `error` also sets `aria-invalid`. */
  status?: FieldStatus
  disabled?: boolean
  required?: boolean
  /** Marks the control invalid (aria-invalid + destructive border). */
  invalid?: boolean
  /** Form field name; one hidden input per selected value is rendered. */
  name?: string
  /** Offer a "Create" row for typed text that no option has as its label; it emits `create`. Needs `searchable`. */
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
  /** Render the panel in a portal on `<body>`, so a dialog or a scroll box cannot clip it. */
  portal?: boolean
  /** Trigger id; falls back to the surrounding Field id, then a generated one. */
  id?: string
  /** Built-in text. Wins over `ConfigProvider` labels and the English defaults. */
  labels?: Partial<MultiSelectLabels>
  /** Reading direction. Defaults to the `ConfigProvider`, then the page. */
  dir?: 'ltr' | 'rtl'
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<MultiSelectProps<V>>(), {
  modelValue: undefined,
  defaultValue: () => [],
  open: undefined,
  options: () => [],
  placeholder: undefined,
  searchable: true,
  searchPlaceholder: undefined,
  emptyText: undefined,
  max: undefined,
  maxVisible: 3,
  actions: true,
  clearable: false,
  size: 'md',
  variant: 'outline',
  shape: 'rounded',
  status: 'default',
  name: undefined,
  id: undefined,
  limit: undefined,
})
const builtIn = useConfigText('multiSelect', props, { placeholder: 'Select...', searchPlaceholder: 'Search...', emptyText: 'No results found' })
const emit = defineEmits<{
  'update:modelValue': [value: V[]]
  'update:open': [open: boolean]
  /** The search box text. */
  'update:searchTerm': [term: string]
  /** The "Create" row was chosen; add the option and select it. */
  create: [text: string]
}>()

const uid = useId()
const configured = useConfigLabels('multiSelect', {
  more: '+{count} more',
  clearSelection: 'Clear selection',
  selectAll: 'Select all',
  clear: 'Clear',
  options: 'Options',
  available: '{count} options available',
  availableOne: '{count} option available',
  selected: '{count} / {max} selected',
  loading: 'Loading options',
  loadError: 'Could not load options',
  create: 'Create "{value}"',
  moreOptions: '{count} more options not shown',
  moreOptionsOne: '{count} more option not shown',
}, ['available', 'moreOptions'])
const labels = computed(() => mergeLabels(configured.value, props.labels as Record<string, string> | undefined, ['available', 'moreOptions']))
const config = useConfig()
const status = computed(() => normalizeStatus(props.status))
const control = useFieldControl({ invalid: () => props.invalid || status.value === 'error', disabled: () => props.disabled, required: () => props.required })
const triggerId = computed(() => props.id ?? control.id.value ?? `multi-select-${uid}`)
const listId = `${uid}-list`
const valueId = `${uid}-value`
const statusId = `${uid}-status`
const nameId = `${uid}-name`
const optionId = (i: number) => `${uid}-opt-${i}`

// WCAG 2.5.3: the trigger shows chips / placeholder text, so an author-supplied name (aria-label or
// aria-labelledby) must be combined with that visible text instead of replacing it.
const attrs = useAttrs()
const authorLabel = computed(() => (typeof attrs['aria-label'] === 'string' ? attrs['aria-label'].trim() : ''))
const authorLabelledby = computed(() => (typeof attrs['aria-labelledby'] === 'string' ? attrs['aria-labelledby'].trim() : ''))
const triggerLabelledby = computed(() => {
  if (authorLabelledby.value) return `${authorLabelledby.value} ${valueId}`
  if (authorLabel.value) return `${nameId} ${valueId}`
  return undefined
})

// Field description, author `aria-describedby` and the hidden success / warning text.
const describedBy = computed(
  () => [attrs['aria-describedby'], control.describedBy.value, status.value === 'success' || status.value === 'warning' ? statusId : undefined].filter(Boolean).join(' ') || undefined,
)
const triggerClasses = computed(() =>
  cn(
    multiSelectTriggerVariants({ size: normalizeFieldSize(props.size), variant: normalizeVariant(props.variant), shape: normalizeShape(props.shape), status: status.value }),
    props.clearable && selected.value.length > 0 && 'pe-14',
  ),
)

const root = ref<HTMLElement>()
const trigger = ref<HTMLButtonElement>()

// The trigger's own text (chips or placeholder) is not a name, so `useRequireAccessibleName` does not apply: look for
// an author name or a `<label>` (Field, `for`, or wrapping) with text.
onMounted(async () => {
  await nextTick()
  const labelled = [...(trigger.value?.labels ?? [])].some((l) => l.textContent?.trim())
  if (!authorLabel.value && !authorLabelledby.value && !labelled) {
    violation('MultiSelect', 'requires-accessible-name', 'needs an accessible name for its trigger. Wrap it in `Field` with a `label`, wrap it in a `<label>`, or set `aria-label` / `aria-labelledby`. The chips or placeholder are not a name.')
  }
  checkOptionValues('MultiSelect', 'option', contractValues(props.options))
})
const searchInput = ref<HTMLInputElement>()
const listbox = ref<HTMLElement>()
const query = ref('')
// A value of an option, or `CREATE_VALUE` for the "Create" row.
const activeValue = shallowRef<V | string | undefined>()

const clean = (v: unknown): V[] => (Array.isArray(v) ? [...new Set(v.filter(isOptionValue) as V[])] : [])
const bound = useResetModel(() => props.modelValue)
const model = useControllable<V[]>(
  () => (props.modelValue === undefined ? undefined : clean(props.modelValue)),
  clean(props.defaultValue),
  (v) => {
    bound.sent()
    emit('update:modelValue', v)
  },
  [],
)
const openState = useControllable<boolean>(
  () => (props.open === undefined ? undefined : !!props.open),
  false,
  (v) => emit('update:open', v),
)
const isOpen = computed(() => openState.value.value && !control.disabled.value)
const selected = model.value
// Disabling closes the list for good; enabling must not bring it back.
watch(
  () => control.disabled.value,
  (disabled) => disabled && openState.value.value && openState.set(false),
)

const groups = computed(() => groupOptions<MultiSelectOption<V>>(props.options))
// Display order: keyboard movement and option ids follow the groups.
const options = computed(() => groups.value.flatMap((g) => g.options))
// Server search replaces the options, so a selected value keeps the label it last had.
const seenLabels = new Map<V, string>()
function labelOf(value: V): string {
  const label = options.value.find((o) => o.value === value)?.label
  if (label === undefined) return (props.ignoreFilter && seenLabels.get(value)) || String(value)
  seenLabels.set(value, label)
  return label
}
watch(options, () => props.ignoreFilter && selected.value.forEach(labelOf), { immediate: true })
const max = computed(() => (typeof props.max === 'number' && Number.isFinite(props.max) && props.max > 0 ? Math.floor(props.max) : undefined))
const limitReached = computed(() => max.value !== undefined && selected.value.length >= max.value)
const matchingGroups = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q || props.ignoreFilter) return groups.value
  return groups.value.map((g) => ({ ...g, options: g.options.filter((o) => String(o.label).toLowerCase().includes(q)) })).filter((g) => g.options.length > 0)
})
const filtered = computed(() => matchingGroups.value.flatMap((g) => g.options))
const shownGroups = computed(() => limitGroups(matchingGroups.value, normalizeLimit(props.limit)))
const shown = computed(() => shownGroups.value.flatMap((g) => g.options))
const hidden = computed(() => filtered.value.length - shown.value.length)
const busyText = computed(() => {
  if (props.loading) return props.loadingText ?? labels.value.loading
  return props.loadError ? (props.loadErrorText ?? labels.value.loadError) : ''
})
const isSelected = (v: V) => selected.value.includes(v)
const isLocked = (o: MultiSelectOption<V>) => !!o.disabled || (!isSelected(o.value) && limitReached.value)
const statusText = computed(() => {
  if (busyText.value) return busyText.value
  if (filtered.value.length === 0) return createText.value ? fillTemplate(labels.value.create, { value: createText.value }) : builtIn.value.emptyText
  return query.value.trim() ? pluralText(labels.value, 'available', filtered.value.length, config.value.locale) : ''
})
const createText = computed(() =>
  props.creatable && props.searchable && !props.loading && !limitReached.value ? creatableText(query.value, options.value.map((o) => o.label)) : '',
)
const createId = `${uid}-create`
const navigable = computed(() => {
  const list: { value: V | string; label: string }[] = shown.value.filter((o) => !o.disabled)
  return createText.value ? [...list, { value: CREATE_VALUE, label: createText.value }] : list
})
function createOption() {
  const text = createText.value
  if (!text || control.disabled.value) return
  query.value = ''
  emit('create', text)
}

const visibleCount = computed(() => {
  const n = Number(props.maxVisible)
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 3
})
const chips = computed(() => selected.value.slice(0, visibleCount.value))
const hiddenCount = computed(() => Math.max(0, selected.value.length - visibleCount.value))
const activeIndex = computed(() => options.value.findIndex((o) => o.value === activeValue.value))
const activeDescendant = computed(() => {
  if (!isOpen.value) return undefined
  if (activeValue.value === CREATE_VALUE) return createId
  return activeIndex.value >= 0 ? optionId(activeIndex.value) : undefined
})

function setOpen(next: boolean) {
  if (next === openState.value.value) return
  if (next && control.disabled.value) return
  openState.set(next)
}

function openWith(seed = '') {
  if (control.disabled.value) return
  query.value = seed
  setOpen(true)
}

function close(refocus = false) {
  setOpen(false)
  query.value = ''
  typeahead = ''
  if (refocus) void nextTick(() => trigger.value?.focus())
}

function toggle(o: MultiSelectOption<V>) {
  if (control.disabled.value || isLocked(o)) return
  model.set(isSelected(o.value) ? selected.value.filter((v) => v !== o.value) : [...selected.value, o.value])
}

function selectAll() {
  if (control.disabled.value || max.value !== undefined) return
  const add = filtered.value.filter((o) => !o.disabled && !isSelected(o.value)).map((o) => o.value)
  if (add.length) model.set([...selected.value, ...add])
}

function clearAll() {
  if (control.disabled.value) return
  const locked = new Set(options.value.filter((o) => o.disabled).map((o) => o.value))
  const next = selected.value.filter((v) => locked.has(v))
  if (next.length !== selected.value.length) model.set(next)
}

function move(delta: number) {
  const list = navigable.value
  if (!list.length) return
  const at = list.findIndex((o) => o.value === activeValue.value)
  const i = at === -1 ? (delta > 0 ? 0 : list.length - 1) : (at + delta + list.length) % list.length
  activeValue.value = list[i].value
}

let typeahead = ''
let typeaheadTimer: ReturnType<typeof setTimeout> | undefined
function typeAhead(char: string) {
  clearTimeout(typeaheadTimer)
  typeahead += char.toLowerCase()
  typeaheadTimer = setTimeout(() => (typeahead = ''), 600)
  jumpToTypeahead()
}
function jumpToTypeahead() {
  const hit = navigable.value.find((o) => String(o.label).toLowerCase().startsWith(typeahead))
  if (hit) activeValue.value = hit.value
}

const printable = (e: KeyboardEvent) => e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey

function onTriggerKeydown(e: KeyboardEvent) {
  if (control.disabled.value) return
  if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
    e.preventDefault()
    openWith()
  } else if (e.key === 'Escape' && isOpen.value) {
    e.preventDefault()
    close(true)
  } else if (printable(e)) {
    e.preventDefault()
    openWith(props.searchable ? e.key : '')
    if (!props.searchable) typeAhead(e.key)
  }
}

function onPanelKeydown(e: KeyboardEvent) {
  // Ctrl/Cmd+A selects every enabled option, unless it should select the typed search text
  if ((e.key === 'a' || e.key === 'A') && (e.ctrlKey || e.metaKey) && !(props.searchable && query.value !== '')) {
    e.preventDefault()
    return selectAll()
  }
  switch (e.key) {
    case 'ArrowDown':
      e.preventDefault()
      return move(1)
    case 'ArrowUp':
      e.preventDefault()
      return move(-1)
    case 'Home':
      if (!props.searchable) {
        e.preventDefault()
        activeValue.value = navigable.value[0]?.value
      }
      return
    case 'End':
      if (!props.searchable) {
        e.preventDefault()
        activeValue.value = navigable.value[navigable.value.length - 1]?.value
      }
      return
    case 'Enter':
    case ' ': {
      // while a search query is being typed, Space is a normal character
      if (e.key === ' ' && props.searchable && query.value !== '') return
      e.preventDefault()
      if (activeValue.value === CREATE_VALUE) return createOption()
      const o = options.value.find((x) => x.value === activeValue.value)
      if (o) toggle(o)
      return
    }
    case 'Escape':
      e.preventDefault()
      e.stopPropagation()
      return close(true)
    case 'Tab': {
      if (!props.portal) return close()
      // The panel is at the end of <body>, so Tab has to go on from the trigger. reka's focus loop must not see the key.
      e.stopPropagation()
      if (e.shiftKey) e.preventDefault()
      trigger.value?.focus()
      return close()
    }
    default:
      if (!props.searchable && printable(e)) typeAhead(e.key)
  }
}

const panel = ref<HTMLElement>()
/** Inside the control, or inside its panel when that is portalled. */
const isOwn = (node: Node) => !!root.value?.contains(node) || !!panel.value?.contains(node)

function onFocusout(e: FocusEvent) {
  const next = e.relatedTarget as Node | null
  if (isOpen.value && next && !isOwn(next)) close()
}

function onDocumentPointerdown(e: Event) {
  if (root.value && !isOwn(e.target as Node)) close()
}

const focusPanel = () => (searchInput.value ?? listbox.value)?.focus()

watch(isOpen, (open) => {
  if (typeof document === 'undefined') return
  if (open) {
    activeValue.value = selected.value.find((v) => navigable.value.some((o) => o.value === v)) ?? navigable.value[0]?.value
    if (typeahead) jumpToTypeahead() // opened by typing on the trigger
    document.addEventListener('pointerdown', onDocumentPointerdown)
    // A portalled panel mounts later, so its own mount event moves the focus.
    if (!props.portal) void nextTick(focusPanel)
  } else document.removeEventListener('pointerdown', onDocumentPointerdown)
})

watch(query, (q) => emit('update:searchTerm', q))
watch([query, navigable], () => {
  if (!navigable.value.some((o) => o.value === activeValue.value)) activeValue.value = navigable.value[0]?.value
})

watch(activeValue, () => {
  void nextTick(() => {
    if (activeIndex.value < 0) return
    const el = listbox.value?.querySelector(`#${CSS.escape(optionId(activeIndex.value))}`)
    el?.scrollIntoView?.({ block: 'nearest' })
  })
})

const dir = useInheritedDirection(() => props.dir)
const initial = clean(props.modelValue ?? props.defaultValue)
useFormReset(
  root,
  (target: ResetTarget) => {
    const next = target ? clean(target.value) : initial
    query.value = ''
    if (next.length !== selected.value.length || next.some((v, i) => v !== selected.value[i])) model.set([...next])
  },
  bound,
)

const requiredInput = ref<HTMLInputElement>()
useNativeValidation(requiredInput)

const Group: FunctionalComponent<{ label?: string; id?: string }> = (p, { slots }) =>
  h('li', { role: 'group', 'aria-labelledby': p.id, 'data-slot': 'multi-select-group' }, [
    h('div', { id: p.id, 'data-slot': 'multi-select-group-label', class: 'px-2 py-1 text-xs font-medium text-muted-foreground' }, p.label),
    h('ul', { role: 'presentation' }, slots.default?.()),
  ])
Group.props = ['label', 'id']

/** Without `portal` the panel renders in place, as a plain element. */
const shell = computed(() =>
  props.portal
    ? { root: PopoverRoot, anchor: PopoverAnchor, portal: PopoverPortal, content: PopoverContent }
    : { root: PassThrough, anchor: PassThrough, portal: PassThrough, content: 'div' },
)
const contentProps = computed(() =>
  props.portal
    ? {
        dir: dir.value,
        side: 'bottom',
        align: 'start',
        sideOffset: 4,
        // Focus, Escape and outside presses are handled here, as for the inline panel.
        onOpenAutoFocus: (e: Event) => {
          e.preventDefault()
          focusPanel()
        },
        onCloseAutoFocus: (e: Event) => e.preventDefault(),
        onEscapeKeyDown: (e: Event) => e.preventDefault(),
        onInteractOutside: (e: Event) => e.preventDefault(),
      }
    : {},
)
const setPanel = (el: unknown) => (panel.value = ((el as { $el?: HTMLElement })?.$el ?? el ?? undefined) as HTMLElement | undefined)

onBeforeUnmount(() => {
  clearTimeout(typeaheadTimer)
  if (typeof document !== 'undefined') document.removeEventListener('pointerdown', onDocumentPointerdown)
})
</script>

<template>
  <div
    ref="root"
    data-slot="multi-select"
    :dir="props.dir"
    :data-state="isOpen ? 'open' : 'closed'"
    :data-disabled="control.disabled.value ? '' : undefined"
    :class="cn('relative w-full', props.class)"
    @focusout="onFocusout"
  >
    <span v-if="authorLabel && !authorLabelledby" :id="nameId" class="sr-only">{{ authorLabel }}</span>
    <component :is="shell.root" :open="isOpen">
    <component :is="shell.anchor" as-child>
    <div class="relative">
      <button
        ref="trigger"
        data-slot="multi-select-trigger"
        type="button"
        :id="triggerId"
        :disabled="control.disabled.value"
        aria-haspopup="listbox"
        :aria-expanded="isOpen"
        :aria-controls="isOpen ? listId : undefined"
        :aria-invalid="control.invalid.value ? 'true' : undefined"
        :aria-required="control.required.value || undefined"
        v-bind="$attrs"
        :aria-describedby="describedBy"
        :aria-label="undefined"
        :aria-labelledby="triggerLabelledby"
        :class="triggerClasses"
        @click="isOpen ? close() : openWith()"
        @keydown="onTriggerKeydown"
      >
        <span :id="valueId" data-slot="multi-select-value" class="flex min-w-0 flex-1 flex-wrap items-center gap-1">
          <span v-if="selected.length === 0" data-slot="multi-select-placeholder" class="truncate text-muted-foreground">{{ builtIn.placeholder }}</span>
          <template v-else>
            <span
              v-for="v in chips"
              :key="v"
              data-slot="multi-select-chip"
              class="inline-flex max-w-40 items-center rounded-sm bg-secondary forced-colors:border px-1.5 py-0.5 text-xs font-medium text-secondary-foreground"
            >
              <slot name="chip" :value="v" :label="labelOf(v)"><span class="truncate">{{ labelOf(v) }}</span></slot>
            </span>
            <span
              v-if="hiddenCount > 0"
              data-slot="multi-select-overflow"
              class="inline-flex items-center rounded-sm bg-muted forced-colors:border px-1.5 py-0.5 text-xs font-medium text-muted-foreground"
            >{{ formatLabel(labels.more, { count: hiddenCount }) }}</span>
          </template>
        </span>
        <FieldStatusIcon :status="status" :id="statusId" class="relative end-auto top-auto shrink-0 translate-y-0" />
        <Icon :icon="faChevronDown" size="sm" class="text-muted-foreground transition-transform motion-reduce:transition-none" :class="isOpen && 'rotate-180'" />
      </button>
      <button
        v-if="clearable && selected.length > 0 && !control.disabled.value"
        data-slot="multi-select-clear"
        type="button"
        :aria-label="labels.clearSelection"
        class="absolute end-8 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground focus-visible:outline-hidden hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 pointer-coarse:size-8"
        @click="clearAll"
      >
        <Icon :icon="faXmark" size="xs" />
      </button>
    </div>
    </component>

    <component :is="shell.portal">
    <component
      :is="shell.content"
      v-if="isOpen"
      :ref="setPanel"
      v-bind="contentProps"
      data-slot="multi-select-content"
      :class="cn(floatingSurface, portal ? 'w-(--reka-popover-trigger-width) min-w-48 overflow-hidden p-1' : 'absolute start-0 top-full mt-1 w-full min-w-48 overflow-hidden p-1')"
      @keydown.capture="portal && $event.key === 'Tab' && onPanelKeydown($event)"
      @keydown="(e: KeyboardEvent) => (!portal || e.key !== 'Tab') && onPanelKeydown(e)"
      @focusout="portal && onFocusout($event)"
    >
      <div v-if="searchable" data-slot="multi-select-search" class="relative mb-1">
        <Icon :icon="faMagnifyingGlass" size="sm" class="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          ref="searchInput"
          v-model="query"
          data-slot="multi-select-search-input"
          type="text"
          autocomplete="off"
          :placeholder="builtIn.searchPlaceholder"
          :aria-label="builtIn.searchPlaceholder"
          :aria-controls="listId"
          :aria-activedescendant="activeDescendant"
          class="h-8 w-full rounded-sm border border-input bg-transparent pe-2 ps-8 text-md focus-visible:outline-hidden placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 md:text-sm pointer-coarse:h-11"
        />
      </div>
      <div v-if="actions" data-slot="multi-select-actions" class="mb-1 flex flex-wrap items-center justify-between gap-x-2 px-1 text-xs">
        <button
          v-if="max === undefined"
          data-slot="multi-select-select-all"
          type="button"
          tabindex="-1"
          class="inline-flex min-h-6 min-w-6 items-center justify-center rounded-sm px-1 font-medium text-primary hover:underline pointer-coarse:min-h-11"
          @mousedown.prevent
          @click="selectAll"
        >{{ labels.selectAll }}</button>
        <span v-else data-slot="multi-select-limit" class="px-1 tabular-nums text-muted-foreground" aria-live="polite">{{ fillTemplate(labels.selected, { count: selected.length, max }, config.locale) }}</span>
        <button
          data-slot="multi-select-clear-all"
          type="button"
          tabindex="-1"
          class="inline-flex min-h-6 min-w-6 items-center justify-center rounded-sm px-1 font-medium text-muted-foreground hover:text-foreground hover:underline pointer-coarse:min-h-11"
          @mousedown.prevent
          @click="clearAll"
        >{{ labels.clear }}</button>
      </div>
      <div data-slot="multi-select-status" role="status" class="sr-only">{{ statusText }}</div>
      <ul
        ref="listbox"
        :id="listId"
        data-slot="multi-select-list"
        role="listbox"
        aria-multiselectable="true"
        :aria-label="labels.options"
        :aria-activedescendant="searchable ? undefined : activeDescendant"
        :tabindex="searchable ? -1 : 0"
        :hidden="filtered.length === 0 && !createText"
        class="max-h-60 overflow-y-auto focus-visible:outline-hidden"
      >
        <component :is="g.label ? Group : PassThrough" v-for="(g, gi) in shownGroups" :key="`g${gi}`" :label="g.label || undefined" :id="g.label ? `${uid}-group-${gi}` : undefined">
          <li
            v-for="o in g.options"
            :id="optionId(options.indexOf(o))"
            :key="o.value"
            data-slot="multi-select-option"
            role="option"
            :aria-selected="isSelected(o.value)"
            :aria-disabled="isLocked(o) || undefined"
            :data-active="o.value === activeValue ? '' : undefined"
            :data-state="isSelected(o.value) ? 'checked' : 'unchecked'"
            :class="['flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm select-none data-[active]:bg-accent data-[active]:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:opacity-50 pointer-coarse:min-h-11', forcedActive]"
            @mousedown.prevent
            @pointermove="!o.disabled && (activeValue = o.value)"
            @click="toggle(o)"
          >
            <span
              aria-hidden="true"
              :class="
                cn(
                  'inline-flex size-4 shrink-0 items-center justify-center rounded-sm border border-input bg-background text-transparent forced-colors:forced-color-adjust-auto',
                  isSelected(o.value) && 'border-primary bg-primary text-primary-foreground',
                )
              "
            ><Icon v-if="isSelected(o.value)" :icon="faCheck" class="size-3" /></span>
            <slot name="option" :option="o" :selected="isSelected(o.value)"><span class="truncate">{{ o.label }}</span></slot>
          </li>
        </component>
        <li
          v-if="createText"
          :id="createId"
          data-slot="multi-select-create"
          role="option"
          aria-selected="false"
          :data-active="activeValue === CREATE_VALUE ? '' : undefined"
          :class="['flex cursor-pointer items-center rounded-sm px-2 py-1.5 text-sm break-all select-none data-[active]:bg-accent data-[active]:text-accent-foreground pointer-coarse:min-h-11', forcedActive]"
          @mousedown.prevent
          @pointermove="activeValue = CREATE_VALUE"
          @click="createOption"
        >{{ fillTemplate(labels.create, { value: createText }) }}</li>
      </ul>
      <div v-if="hidden" data-slot="multi-select-more" class="px-2 py-1.5 text-xs text-muted-foreground">{{ pluralText(labels, 'moreOptions', hidden, config.locale) }}</div>
      <div v-if="loading" data-slot="multi-select-loading" aria-hidden="true" class="px-2 py-3 text-center text-sm text-muted-foreground">{{ busyText }}</div>
      <div v-else-if="loadError" data-slot="multi-select-load-error" aria-hidden="true" class="px-2 py-3 text-center text-sm text-destructive">{{ busyText }}</div>
      <div v-else-if="filtered.length === 0 && !createText" data-slot="multi-select-empty" class="px-2 py-3 text-center text-sm text-muted-foreground">
        <slot name="empty">{{ builtIn.emptyText }}</slot>
      </div>
    </component>
    </component>
    </component>

    <input
      v-if="control.required.value && !selected.length"
      ref="requiredInput"
      data-slot="multi-select-required"
      type="text"
      required
      tabindex="-1"
      aria-hidden="true"
      class="sr-only"
      value=""
      :disabled="control.disabled.value"
      @focus="trigger?.focus()"
    />
    <template v-if="name">
      <input v-for="v in selected" :key="v" data-slot="multi-select-input" type="hidden" :name="name" :value="v" :disabled="control.disabled.value" />
    </template>
  </div>
</template>
