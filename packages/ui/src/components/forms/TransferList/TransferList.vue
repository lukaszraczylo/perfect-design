<script setup lang="ts" generic="V extends string | number = string">
import { computed, nextTick, onMounted, ref, shallowRef, useId, watch, type HTMLAttributes } from 'vue'
import { cn } from '../../../lib/cn'
import { faCheck, faMagnifyingGlass } from '../../../lib/icons'
import { fillTemplate, mergeLabels, pluralText } from '../../../lib/plural'
import { focusRing } from '../../../lib/styles'
import { useConfig, useConfigLabels } from '../../layout/ConfigProvider/config'
import Button from '../../primitives/Button/Button.vue'
import Icon from '../../primitives/Icon/Icon.vue'
import { checkOptionValues, useRequireGroupName } from '../CheckboxCard/contract-helpers'
import { useControllable } from '../CheckboxCard/use-controllable'
import { forcedActive } from '../Combobox/forced'
import { contractValues, groupOptions, isOptionValue } from '../Combobox/options'
import { useFieldControl } from '../Field/useFieldContext'
import { useFormReset, useResetModel, type ResetTarget } from '../Field/useFormReset'
import { useNativeValidation } from '../Field/useNativeValidation'
import { useAnnouncer } from '../TimeInput/announce'

export interface TransferListOption<V extends string | number = string> {
  value: V
  label: string
  /** Stays in the list it is in. */
  disabled?: boolean
}

export interface TransferListLabels {
  available: string
  chosen: string
  search: string
  add: string
  addAll: string
  remove: string
  removeAll: string
  empty: string
  noResults: string
  required: string
  added: string
  addedZero?: string
  addedOne?: string
  addedTwo?: string
  addedFew?: string
  addedMany?: string
  removed: string
  removedZero?: string
  removedOne?: string
  removedTwo?: string
  removedFew?: string
  removedMany?: string
}

export interface TransferListProps<V extends string | number = string> {
  /** Every item, chosen or not. */
  options?: TransferListOption<V>[]
  /** Chosen values, in the order they were added. Omit for uncontrolled use. */
  modelValue?: V[]
  /** Chosen values at the start when uncontrolled. */
  defaultValue?: V[]
  /** Show a search box above each list. */
  searchable?: boolean
  disabled?: boolean
  /** At least one item must be chosen. */
  required?: boolean
  invalid?: boolean
  /** Form field name; one hidden input per chosen value. */
  name?: string
  /** Built-in text. Wins over `ConfigProvider` labels and the English defaults. */
  labels?: Partial<TransferListLabels>
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<TransferListProps<V>>(), {
  options: () => [],
  modelValue: undefined,
  defaultValue: () => [],
  searchable: true,
})
const emit = defineEmits<{ 'update:modelValue': [value: V[]] }>()
defineSlots<{ option?: (p: { option: TransferListOption<V> }) => unknown }>()

const configured = useConfigLabels(
  'transferList',
  {
    available: 'Available',
    chosen: 'Chosen',
    search: 'Search {list}',
    add: 'Add selected',
    addAll: 'Add all',
    remove: 'Remove selected',
    removeAll: 'Remove all',
    empty: 'No items',
    noResults: 'No matches',
    required: 'Required',
    added: '{count} items added',
    addedOne: '{count} item added',
    removed: '{count} items removed',
    removedOne: '{count} item removed',
  },
  ['added', 'removed'],
)
const labels = computed(() => mergeLabels(configured.value, props.labels as Record<string, string> | undefined, ['added', 'removed']))
const config = useConfig()
const control = useFieldControl({ invalid: () => props.invalid, disabled: () => props.disabled, required: () => props.required })
const uid = useId()

const clean = (v: unknown): V[] => (Array.isArray(v) ? [...new Set(v.filter(isOptionValue) as V[])] : [])
const bound = useResetModel(() => props.modelValue)
const model = useControllable<V[]>(
  () => (props.modelValue === undefined ? undefined : clean(props.modelValue)),
  clean(props.defaultValue),
  (value) => {
    bound.sent()
    emit('update:modelValue', value)
  },
  [],
)
const chosen = model.value
const options = computed(() => groupOptions<TransferListOption<V>>(props.options).flatMap((g) => g.options))

type Side = 'available' | 'chosen'
const SIDES: Side[] = ['available', 'chosen']
const items = computed<Record<Side, TransferListOption<V>[]>>(() => {
  const picked = new Set(chosen.value)
  const byValue = new Map(options.value.map((o) => [o.value, o]))
  return {
    available: options.value.filter((o) => !picked.has(o.value)),
    // A chosen value without an option stays visible, so that it can be removed.
    chosen: chosen.value.map((v) => byValue.get(v) ?? { value: v, label: String(v) }),
  }
})

const query = ref<Record<Side, string>>({ available: '', chosen: '' })
const shown = computed(() => {
  const match = (side: Side) => {
    const term = props.searchable ? query.value[side].trim().toLocaleLowerCase() : ''
    return term ? items.value[side].filter((o) => String(o.label).toLocaleLowerCase().includes(term)) : items.value[side]
  }
  return { available: match('available'), chosen: match('chosen') }
})

const checked = shallowRef<Record<Side, Set<V>>>({ available: new Set(), chosen: new Set() })
const active = shallowRef<Partial<Record<Side, V>>>({})
const focused = ref<Side>()
/** Checked rows that are on screen and can move: a search must not move what it hides. */
const selection = (side: Side) => shown.value[side].filter((o) => !o.disabled && checked.value[side].has(o.value))
const movable = (side: Side) => shown.value[side].filter((o) => !o.disabled)
const activeOf = (side: Side) => shown.value[side].find((o) => o.value === active.value[side]) ?? shown.value[side][0]

const lists = new Map<Side, HTMLElement>()
const setList = (side: Side, el: unknown) => (el instanceof HTMLElement ? lists.set(side, el) : lists.delete(side))
const ids = (side: Side) => ({ title: `${uid}-${side}-title`, list: `${uid}-${side}-list` })
const optionId = (side: Side, option: TransferListOption<V>) => `${uid}-${side}-${items.value[side].indexOf(option)}`

function setChecked(side: Side, next: Set<V>) {
  checked.value = { ...checked.value, [side]: next }
}
function toggle(side: Side, option: TransferListOption<V>) {
  active.value = { ...active.value, [side]: option.value }
  if (control.disabled.value || option.disabled) return
  const next = new Set(checked.value[side])
  if (!next.delete(option.value)) next.add(option.value)
  setChecked(side, next)
}

const { message, announce } = useAnnouncer()
function move(from: Side, moving: TransferListOption<V>[]) {
  if (control.disabled.value || !moving.length) return
  const values = moving.map((o) => o.value)
  const set = new Set(values)
  model.set(from === 'available' ? [...chosen.value, ...values] : chosen.value.filter((v) => !set.has(v)))
  setChecked(from, new Set([...checked.value[from]].filter((v) => !set.has(v))))
  announce(pluralText(labels.value, from === 'available' ? 'added' : 'removed', values.length, config.value.locale))
}

const BUTTONS: { key: 'add' | 'addAll' | 'remove' | 'removeAll'; from: Side; all: boolean }[] = [
  { key: 'add', from: 'available', all: false },
  { key: 'addAll', from: 'available', all: true },
  { key: 'remove', from: 'chosen', all: false },
  { key: 'removeAll', from: 'chosen', all: true },
]
const moving = (b: (typeof BUTTONS)[number]) => (b.all ? movable(b.from) : selection(b.from))
function press(b: (typeof BUTTONS)[number], event: Event) {
  const button = event.currentTarget as HTMLButtonElement
  move(b.from, moving(b))
  // The button that just ran out of work is disabled and would drop the focus on the page.
  void nextTick(() => {
    if (button.disabled) lists.get(b.from === 'available' ? 'chosen' : 'available')?.focus()
  })
}

function setActive(side: Side, index: number) {
  const list = shown.value[side]
  const option = list[Math.max(0, Math.min(index, list.length - 1))]
  if (!option) return
  active.value = { ...active.value, [side]: option.value }
  void nextTick(() => document.getElementById(optionId(side, option))?.scrollIntoView?.({ block: 'nearest' }))
}

function onKeydown(side: Side, e: KeyboardEvent) {
  const current = activeOf(side)
  const at = current ? shown.value[side].indexOf(current) : -1
  if ((e.key === 'a' || e.key === 'A') && (e.ctrlKey || e.metaKey)) {
    if (!control.disabled.value) setChecked(side, new Set(movable(side).map((o) => o.value)))
  } else if (e.altKey || e.ctrlKey || e.metaKey) return
  else if (e.key === 'ArrowDown') setActive(side, at + 1)
  else if (e.key === 'ArrowUp') setActive(side, at - 1)
  else if (e.key === 'Home') setActive(side, 0)
  else if (e.key === 'End') setActive(side, shown.value[side].length - 1)
  else if (e.key === ' ') current && toggle(side, current)
  else if (e.key === 'Enter') {
    const picked = selection(side)
    const next = shown.value[side][at + 1] ?? shown.value[side][at - 1]
    move(side, picked.length ? picked : current && !current.disabled ? [current] : [])
    if (!picked.length && next) active.value = { ...active.value, [side]: next.value }
  } else return
  e.preventDefault()
}

const root = ref<HTMLElement>()
const initial = clean(props.modelValue ?? props.defaultValue)
useFormReset(
  root,
  (target: ResetTarget) => {
    const next = target ? clean(target.value) : initial
    query.value = { available: '', chosen: '' }
    checked.value = { available: new Set(), chosen: new Set() }
    if (next.length !== chosen.value.length || next.some((v, i) => v !== chosen.value[i])) model.set([...next])
  },
  bound,
)
const requiredInput = ref<HTMLInputElement>()
useNativeValidation(requiredInput)
watch(
  () => control.disabled.value,
  (disabled) => disabled && (checked.value = { available: new Set(), chosen: new Set() }),
)

useRequireGroupName('TransferList', () => root.value, 'Wrap it in `Field` with a `label`, put it in a `Fieldset` with a legend, or set `aria-label` / `aria-labelledby`. The list headings do not say what is being chosen.')
onMounted(() => checkOptionValues('TransferList', 'option', contractValues(props.options)))

const requiredId = `${uid}-required`
const describedBy = computed(() => [control.describedBy.value, control.required.value ? requiredId : undefined].filter(Boolean).join(' ') || undefined)
</script>

<template>
  <div
    :id="control.id.value"
    ref="root"
    data-slot="transfer-list"
    role="group"
    :aria-labelledby="control.labelledBy()"
    :aria-describedby="describedBy"
    :data-disabled="control.disabled.value ? '' : undefined"
    :class="cn('flex w-full min-w-0 flex-col gap-3 sm:flex-row sm:items-stretch', props.class)"
  >
    <span v-if="control.required.value" :id="requiredId" data-slot="transfer-list-required-text" class="sr-only">{{ labels.required }}</span>
    <template v-for="side in SIDES" :key="side">
      <div
        v-if="side === 'chosen'"
        data-slot="transfer-list-actions"
        class="flex flex-row flex-wrap items-center justify-center gap-2 sm:flex-col sm:items-stretch"
      >
        <Button
          v-for="b in BUTTONS"
          :key="b.key"
          :data-slot="`transfer-list-${b.key === 'addAll' ? 'add-all' : b.key === 'removeAll' ? 'remove-all' : b.key}`"
          variant="outline"
          size="sm"
          class="pointer-coarse:min-h-11"
          :disabled="control.disabled.value || !moving(b).length"
          @click="(e: Event) => press(b, e)"
        >{{ labels[b.key] }}</Button>
      </div>
      <div :data-slot="`transfer-list-${side}`" class="flex min-w-0 flex-1 flex-col gap-1.5">
        <div :id="ids(side).title" data-slot="transfer-list-title" class="text-sm font-medium">
          {{ labels[side] }} <span class="font-normal text-muted-foreground tabular-nums">({{ items[side].length }})</span>
        </div>
        <div v-if="searchable" class="relative">
          <Icon :icon="faMagnifyingGlass" size="sm" class="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            v-model="query[side]"
            data-slot="transfer-list-search"
            type="text"
            autocomplete="off"
            :disabled="control.disabled.value"
            :placeholder="fillTemplate(labels.search, { list: labels[side] })"
            :aria-label="fillTemplate(labels.search, { list: labels[side] })"
            :aria-controls="ids(side).list"
            class="h-8 w-full rounded-md border border-input bg-transparent pe-2 ps-8 text-md placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-hidden disabled:opacity-50 md:text-sm pointer-coarse:h-11"
            @keydown.enter.prevent
          />
        </div>
        <ul
          :id="ids(side).list"
          :ref="(el) => setList(side, el)"
          data-slot="transfer-list-list"
          role="listbox"
          aria-multiselectable="true"
          :aria-labelledby="ids(side).title"
          :aria-describedby="describedBy"
          :aria-disabled="control.disabled.value || undefined"
          :aria-required="side === 'chosen' && control.required.value ? 'true' : undefined"
          :aria-invalid="side === 'chosen' && control.invalid.value ? 'true' : undefined"
          :aria-activedescendant="activeOf(side) ? optionId(side, activeOf(side)!) : undefined"
          :tabindex="control.disabled.value ? -1 : 0"
          :class="['h-56 overflow-y-auto rounded-md border border-input p-1 text-sm aria-disabled:opacity-50 aria-invalid:border-destructive', focusRing]"
          @keydown="onKeydown(side, $event)"
          @focus="focused = side"
          @blur="focused = undefined"
        >
          <li
            v-for="o in shown[side]"
            :id="optionId(side, o)"
            :key="o.value"
            data-slot="transfer-list-option"
            role="option"
            :aria-selected="checked[side].has(o.value)"
            :aria-disabled="o.disabled || undefined"
            :data-active="focused === side && activeOf(side)?.value === o.value ? '' : undefined"
            :class="['flex min-h-8 cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 select-none data-[active]:bg-accent data-[active]:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:opacity-50 pointer-coarse:min-h-11', forcedActive]"
            @click="toggle(side, o)"
            @dblclick="!o.disabled && move(side, [o])"
          >
            <span
              aria-hidden="true"
              :class="
                cn(
                  'inline-flex size-4 shrink-0 items-center justify-center rounded-sm border border-input bg-background text-transparent forced-colors:forced-color-adjust-auto',
                  checked[side].has(o.value) && 'border-primary bg-primary text-primary-foreground',
                )
              "
            ><Icon v-if="checked[side].has(o.value)" :icon="faCheck" class="size-3" /></span>
            <slot name="option" :option="o"><span class="min-w-0 break-words">{{ o.label }}</span></slot>
          </li>
          <li v-if="!shown[side].length" data-slot="transfer-list-empty" role="option" aria-disabled="true" aria-selected="false" class="px-2 py-3 text-center text-muted-foreground">
            {{ items[side].length ? labels.noResults : labels.empty }}
          </li>
        </ul>
      </div>
    </template>

    <div data-slot="transfer-list-status" role="status" class="sr-only">{{ message }}</div>
    <input
      v-if="control.required.value && !chosen.length"
      ref="requiredInput"
      data-slot="transfer-list-required"
      type="text"
      required
      tabindex="-1"
      aria-hidden="true"
      class="sr-only"
      value=""
      :disabled="control.disabled.value"
      @focus="lists.get('available')?.focus()"
    />
    <template v-if="name">
      <input v-for="v in chosen" :key="v" data-slot="transfer-list-input" type="hidden" :name="name" :value="v" :disabled="control.disabled.value" />
    </template>
  </div>
</template>
