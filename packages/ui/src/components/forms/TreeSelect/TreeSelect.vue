<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useAttrs, useId, watch, type HTMLAttributes } from 'vue'
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { cn } from '../../../lib/cn'
import { violation } from '../../../lib/contract'
import { isRtl } from '../../../lib/direction'
import { faCheck, faChevronDown, faChevronRight, faMagnifyingGlass, faMinus, faXmark } from '../../../lib/icons'
import { fillTemplate, mergeLabels, pluralText } from '../../../lib/plural'
import { floatingSurface, focusRing } from '../../../lib/styles'
import { branchIds, checkState, enabledLeafIds, flattenTree, leafIds, type FlatTreeNode, type TreeCheckState, type TreeItem } from '../../data-display/Tree/flatten'
import { checkNodeIds } from '../../data-display/Tree/nodes'
import { treeCheckboxVariants, treeItemVariants } from '../../data-display/Tree/variants'
import { useConfig, useConfigLabels } from '../../layout/ConfigProvider/config'
import Icon from '../../primitives/Icon/Icon.vue'
import { useControllable } from '../CheckboxCard/use-controllable'
import FieldStatusIcon from '../Field/FieldStatusIcon.vue'
import { normalizeFieldSize, normalizeShape, normalizeStatus, normalizeVariant, type FieldShape, type FieldStatus, type FieldVariant } from '../Field/field-variants'
import { useFieldControl } from '../Field/useFieldContext'
import { useFormReset, useResetModel } from '../Field/useFormReset'
import { useNativeValidation } from '../Field/useNativeValidation'
import { treeSelectTriggerVariants } from './variants'
import { useTreeWindow } from './useTreeWindow'

export interface TreeSelectLabels {
  placeholder: string
  search: string
  empty: string
  clearSelection: string
  more: string
  options: string
  loading: string
  required: string
  results: string
  resultsZero?: string
  resultsOne?: string
  resultsTwo?: string
  resultsFew?: string
  resultsMany?: string
}

export interface TreeSelectProps {
  /** The hierarchy, the same nodes as `Tree`. */
  items?: TreeItem[]
  /** Selected id, or ids with `multiple` (v-model). Omit for uncontrolled use. */
  modelValue?: string | string[] | null
  /** Initial selection when uncontrolled. */
  defaultValue?: string | string[]
  /** Pick several nodes; the popup stays open. */
  multiple?: boolean
  /** With `multiple`: a branch checks all its enabled leaves and the model holds leaf ids. */
  cascade?: boolean
  /** Only nodes without children can be in the model. */
  leafOnly?: boolean
  /** Expanded branch ids (v-model:expanded). */
  expanded?: string[]
  defaultExpanded?: string[]
  /** Open state (v-model:open). */
  open?: boolean
  /** Show the search box. */
  searchable?: boolean
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
  /** Show a clear button while something is selected. */
  clearable?: boolean
  /** Chips shown in the trigger before the rest collapse into "+N more". */
  maxVisible?: number
  size?: 'xs' | 'sm' | 'md' | 'lg'
  variant?: FieldVariant
  shape?: FieldShape
  status?: FieldStatus
  disabled?: boolean
  /** The value is shown and submitted but cannot change. */
  readonly?: boolean
  required?: boolean
  invalid?: boolean
  /** Form field name; one hidden input per selected id is rendered. */
  name?: string
  /** Trigger id; falls back to the surrounding Field id, then a generated one. */
  id?: string
  /** Server search: show `items` as given, without the built-in filter. Pair it with `update:searchTerm`. */
  ignoreFilter?: boolean
  /** Render only the rows near the scroll position. For long trees. */
  virtual?: boolean
  /** Row height in pixels for `virtual`. */
  rowHeight?: number
  /** Built-in text. Wins over `ConfigProvider` labels and the English defaults. */
  labels?: Partial<TreeSelectLabels>
  class?: HTMLAttributes['class']
}

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<TreeSelectProps>(), {
  items: () => [],
  modelValue: undefined,
  defaultValue: undefined,
  expanded: undefined,
  defaultExpanded: undefined,
  open: undefined,
  searchable: true,
  placeholder: undefined,
  searchPlaceholder: undefined,
  emptyText: undefined,
  maxVisible: 3,
  size: 'md',
  variant: 'outline',
  shape: 'rounded',
  status: 'default',
  name: undefined,
  id: undefined,
  rowHeight: undefined,
})
const emit = defineEmits<{
  'update:modelValue': [value: string | string[] | null]
  'update:open': [open: boolean]
  'update:expanded': [ids: string[]]
  /** The search box text; `''` when the popup closes. */
  'update:searchTerm': [term: string]
  /** An open node has `hasChildren` and no `children` yet: fetch them and set them on the item. */
  'load-children': [item: TreeItem]
}>()
defineSlots<{
  item?: (p: { item: TreeItem; level: number; expanded: boolean; selected: boolean; state: TreeCheckState }) => unknown
  empty?: () => unknown
}>()

const configured = useConfigLabels(
  'treeSelect',
  {
    placeholder: 'Select...',
    search: 'Search...',
    empty: 'No results found',
    clearSelection: 'Clear selection',
    more: '+{count} more',
    options: 'Options',
    loading: 'Loading',
    required: 'Required',
    results: '{count} results',
    resultsOne: '{count} result',
  },
  ['results'],
)
const labels = computed(() => mergeLabels(configured.value, props.labels as Record<string, string> | undefined, ['results']))
const config = useConfig()
const placeholderText = computed(() => props.placeholder ?? labels.value.placeholder)
const searchText = computed(() => props.searchPlaceholder ?? labels.value.search)
const emptyMessage = computed(() => props.emptyText ?? labels.value.empty)

const status = computed(() => normalizeStatus(props.status))
const control = useFieldControl({ invalid: () => props.invalid || status.value === 'error', disabled: () => props.disabled, required: () => props.required })
const locked = computed(() => control.disabled.value || !!props.readonly)

const uid = useId()
const triggerId = computed(() => props.id ?? control.id.value ?? `tree-select-${uid}`)
const valueId = `${uid}-value`
const statusId = `${uid}-status`
const requiredId = `${uid}-required`
const nameId = `${uid}-name`

const attrs = useAttrs()
const authorLabel = computed(() => (typeof attrs['aria-label'] === 'string' ? attrs['aria-label'].trim() : ''))
const authorLabelledby = computed(() => (typeof attrs['aria-labelledby'] === 'string' ? attrs['aria-labelledby'].trim() : ''))
// The visible value stays part of the name when the author supplies one (WCAG 2.5.3).
const triggerLabelledby = computed(() => {
  if (authorLabelledby.value) return `${authorLabelledby.value} ${valueId}`
  return authorLabel.value ? `${nameId} ${valueId}` : undefined
})
const describedBy = computed(
  () =>
    [attrs['aria-describedby'], control.describedBy.value, status.value === 'success' || status.value === 'warning' ? statusId : undefined, control.required.value ? requiredId : undefined]
      .filter(Boolean)
      .join(' ') || undefined,
)

const clean = (value: unknown): string[] => {
  const list = [...new Set((Array.isArray(value) ? value : [value]).filter((x): x is string => typeof x === 'string' && x !== ''))]
  return props.multiple ? list : list.slice(0, 1)
}
const bound = useResetModel(() => props.modelValue)
const model = useControllable<string[]>(
  () => (props.modelValue === undefined ? undefined : clean(props.modelValue)),
  clean(props.defaultValue),
  (value) => {
    bound.sent()
    emit('update:modelValue', props.multiple ? value : (value[0] ?? null))
  },
  [],
)
const expansion = useControllable<string[]>(
  () => (Array.isArray(props.expanded) ? props.expanded : undefined),
  props.defaultExpanded ?? [],
  (ids) => emit('update:expanded', ids),
  [],
)
const opening = useControllable<boolean>(
  () => (props.open === undefined ? undefined : !!props.open),
  false,
  (value) => emit('update:open', value),
)
const isOpen = computed(() => opening.value.value && !locked.value)
function setOpen(next: boolean) {
  if (next === opening.value.value || (next && locked.value)) return
  opening.set(next)
}
watch(locked, (now) => now && setOpen(false))

// Every node, collapsed ones included.
const index = computed(() => new Map(flattenTree(props.items, new Set(branchIds(props.items))).map((n) => [n.item.id, n])))
const cascading = computed(() => !!props.multiple && !!props.cascade)
// In cascade mode a branch id in the model stands for its leaves. The model itself changes only on a user action.
const picked = computed(() => {
  if (!cascading.value) return new Set(model.value.value)
  const out = new Set<string>()
  for (const id of model.value.value) {
    const whole = props.ignoreFilter ? beforeSearch.value.get(id)?.item : undefined
    const item = whole?.children?.length ? whole : index.value.get(id)?.item
    if (!item?.children?.length) out.add(id)
    else {
      const enabled = enabledLeafIds(item)
      for (const leaf of enabled.length ? enabled : leafIds(item)) out.add(leaf)
    }
  }
  return out
})
const values = computed(() => [...picked.value])

/** Ids a pick of this node changes; none when it cannot be picked. */
function targets(node: FlatTreeNode): string[] {
  const { item, hasChildren } = index.value.get(node.item.id) ?? node
  if (item.disabled) return []
  if (cascading.value) return enabledLeafIds(item).filter((id) => !props.leafOnly || !index.value.get(id)?.hasChildren)
  return props.leafOnly && hasChildren ? [] : [item.id]
}
const hasState = (node: FlatTreeNode) => cascading.value || !(props.leafOnly && node.hasChildren)
function stateOf(node: FlatTreeNode): TreeCheckState {
  const item = index.value.get(node.item.id)?.item ?? node.item
  if (cascading.value) return checkState(item, picked.value)
  return picked.value.has(item.id) ? 'checked' : 'unchecked'
}
const ARIA_CHECKED = { checked: 'true', unchecked: 'false', indeterminate: 'mixed' } as const

const query = ref('')
const term = computed(() => (props.searchable ? query.value.trim().toLocaleLowerCase() : ''))
// A server result can hold part of a branch, so a picked branch expands from the items last seen without a search.
const beforeSearch = shallowRef(index.value)
watch(index, (next) => !term.value && (beforeSearch.value = next), { flush: 'sync' })
/** The matches and their ancestors, with the ancestors open. */
const found = computed(() => {
  if (!term.value) return null
  const open = new Set<string>()
  // The server has done the search: keep its tree, open it, and count its ends.
  if (props.ignoreFilter) {
    const all = flattenTree(props.items, new Set(branchIds(props.items)))
    for (const id of branchIds(props.items)) open.add(id)
    return { items: props.items, open, count: all.filter((n) => !n.item.children?.length).length }
  }
  let count = 0
  const path = new Set<TreeItem>()
  const prune = (nodes: readonly TreeItem[]): TreeItem[] =>
    nodes.flatMap((node) => {
      if (!node || typeof node !== 'object' || path.has(node)) return []
      path.add(node)
      const kids = Array.isArray(node.children) ? prune(node.children) : []
      path.delete(node)
      const hit = String(node.label ?? '').toLocaleLowerCase().includes(term.value)
      if (hit) count++
      if (kids.length) {
        open.add(node.id)
        return [{ ...node, children: kids }]
      }
      return hit ? [node] : []
    })
  return { items: prune(props.items), open, count }
})
// Branches opened or closed by hand during a search; the next term starts again.
const overrides = ref(new Map<string, boolean>())
watch(term, () => (overrides.value = new Map()))
const openIds = computed(() => {
  if (!found.value) return new Set(expansion.value.value)
  const out = new Set(found.value.open)
  for (const [id, open] of overrides.value) open ? out.add(id) : out.delete(id)
  return out
})
const rows = computed(() => (isOpen.value ? flattenTree(found.value?.items ?? props.items, openIds.value) : []))
const busy = computed(() => rows.value.some((n) => n.item.loading))
const announcement = computed(() => {
  if (busy.value) return labels.value.loading
  if (!rows.value.length) return emptyMessage.value
  return found.value ? pluralText(labels.value, 'results', found.value.count, config.value.locale) : ''
})

function setExpanded(id: string, open: boolean) {
  if (openIds.value.has(id) === open) return
  if (found.value) overrides.value = new Map(overrides.value).set(id, open)
  else expansion.set(open ? [...expansion.value.value, id] : expansion.value.value.filter((x) => x !== id))
}
function toggle(node: FlatTreeNode) {
  if (node.item.disabled || !node.hasChildren) return
  setExpanded(node.item.id, !openIds.value.has(node.item.id))
}
function pick(node: FlatTreeNode) {
  const ids = targets(node)
  if (locked.value || !ids.length) return
  if (!props.multiple) {
    model.set(ids)
    setOpen(false)
    return
  }
  const next = new Set(picked.value)
  const all = ids.every((id) => next.has(id))
  for (const id of ids) all ? next.delete(id) : next.add(id)
  model.set([...next])
}
function activate(node: FlatTreeNode) {
  activeId.value = node.item.id
  if (node.item.disabled) return
  if (targets(node).length) pick(node)
  else toggle(node)
}
/** Cannot be picked again: disabled, or in cascade mode below a disabled branch. */
function isKept(id: string): boolean {
  const seen = new Set<string>()
  for (let node = index.value.get(id); node && !seen.has(node.item.id); node = index.value.get(node.parentId ?? '')) {
    if (node.item.disabled) return true
    if (!cascading.value) return false
    seen.add(node.item.id)
  }
  return false
}
function clear() {
  if (locked.value) return
  const next = values.value.filter(isKept)
  if (next.length !== values.value.length) model.set(next)
  // The button goes away with the selection.
  void nextTick(() => trigger.value?.focus())
}

// Server search replaces the items, so a selected id keeps the label it last had.
const seenLabels = new Map<string, string>()
function labelOf(id: string): string {
  const label = index.value.get(id)?.item.label
  if (label === undefined) return (props.ignoreFilter && seenLabels.get(id)) || id
  seenLabels.set(id, label)
  return label
}
watch(index, () => props.ignoreFilter && values.value.forEach(labelOf), { immediate: true, flush: 'sync' })
const visibleCount = computed(() => {
  const n = Number(props.maxVisible)
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 3
})
const chips = computed(() => values.value.slice(0, visibleCount.value))
const hiddenCount = computed(() => values.value.length - chips.value.length)

const root = ref<HTMLElement>()
const triggerRef = ref<{ $el?: HTMLElement } | HTMLButtonElement | null>(null)
const trigger = computed(() => ((triggerRef.value as { $el?: HTMLElement } | null)?.$el ?? triggerRef.value ?? undefined) as HTMLButtonElement | undefined)
const searchInput = ref<HTMLInputElement>()
const treeEl = ref<HTMLElement>()
const activeId = ref<string | null>(null)
const tabbableId = computed(() => {
  const ids = rows.value.map((n) => n.item.id)
  if (activeId.value !== null && ids.includes(activeId.value)) return activeId.value
  return values.value.find((id) => ids.includes(id)) ?? ids[0] ?? null
})
watch(query, (q) => emit('update:searchTerm', q))
const windowed = useTreeWindow<FlatTreeNode>({
  enabled: () => !!props.virtual,
  rows: () => rows.value,
  id: (node) => node.item.id,
  keep: () => tabbableId.value,
  rowHeight: () => props.rowHeight,
  list: () => treeEl.value,
})
watch(term, () => {
  if (!props.virtual || !treeEl.value) return
  treeEl.value.scrollTop = 0
  windowed.read()
})
watch(treeEl, (el) => el && windowed.show(tabbableId.value), { flush: 'post' })
const els = new Map<string, HTMLElement>()
function setEl(id: string, el: unknown) {
  if (el instanceof HTMLElement) els.set(id, el)
  else els.delete(id)
}
function focusRow(id: string | null | undefined) {
  if (id === null || id === undefined) return
  activeId.value = id
  void nextTick(() => els.get(id)?.focus())
}

// reka-ui stamps `ltr` on portalled content, which would ignore a right-to-left page.
const contentDir = ref<'rtl'>()
const readDirection = () => (contentDir.value = isRtl(root.value) ? 'rtl' : undefined)

/** Expands the ancestors of the first selected node. */
function reveal() {
  const first = values.value.find((id) => index.value.has(id))
  if (first === undefined) return
  const open = new Set(expansion.value.value)
  const missing: string[] = []
  for (let id = index.value.get(first)!.parentId; id !== null; id = index.value.get(id)?.parentId ?? null) if (!open.has(id)) missing.push(id)
  if (missing.length) expansion.set([...expansion.value.value, ...missing])
  activeId.value = first
}
let tabbedOut = false
let typed = ''
let typedTimer: ReturnType<typeof setTimeout> | undefined
watch(isOpen, (open) => {
  if (open) {
    tabbedOut = false
    readDirection()
    reveal()
  } else {
    query.value = ''
    typed = ''
    activeId.value = null
  }
})
onMounted(() => {
  if (!isOpen.value) return
  readDirection()
  reveal()
})
onBeforeUnmount(() => clearTimeout(typedTimer))

function onOpenAutoFocus(event: Event) {
  event.preventDefault()
  if (searchInput.value) searchInput.value.focus()
  else focusRow(tabbableId.value)
}
function onCloseAutoFocus(event: Event) {
  // Tab already moved focus on; taking it back would trap the keyboard.
  if (tabbedOut) event.preventDefault()
}

// A focused row that disappears (new items, a finished load) must not drop focus to `body`.
let hadFocus = false
watch(rows, () => (hadFocus = !!treeEl.value?.contains(document.activeElement)), { flush: 'pre' })
watch(
  rows,
  () => {
    if (!hadFocus || !isOpen.value || treeEl.value?.contains(document.activeElement)) return
    if (rows.value.length) focusRow(tabbableId.value)
    else (searchInput.value ?? trigger.value)?.focus()
  },
  { flush: 'post' },
)

// The `Tree` loader contract: one request per opening of a node; closing it allows a retry.
const requested = new Set<string>()
function syncLazy() {
  for (const id of requested) if (!openIds.value.has(id)) requested.delete(id)
  for (const { item } of rows.value) {
    if (item.hasChildren !== true || item.children !== undefined || !openIds.value.has(item.id) || item.loading || item.disabled || requested.has(item.id)) continue
    requested.add(item.id)
    emit('load-children', index.value.get(item.id)?.item ?? item)
  }
}
watch([rows, () => rows.value.map((n) => n.item.children)], syncLazy, { flush: 'post' })

const printable = (e: KeyboardEvent) => e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey

function typeAhead(char: string, from: number) {
  clearTimeout(typedTimer)
  typed += char.toLocaleLowerCase()
  typedTimer = setTimeout(() => (typed = ''), 600)
  // One letter moves on from the focused row; a longer term may stay on it.
  const start = typed.length === 1 ? from + 1 : from
  const ordered = [...rows.value.slice(start), ...rows.value.slice(0, start)]
  focusRow(ordered.find((n) => String(n.item.label).toLocaleLowerCase().startsWith(typed))?.item.id)
}

function onTreeKeydown(e: KeyboardEvent) {
  const list = rows.value
  const id = (e.target as HTMLElement).closest<HTMLElement>('[data-slot="tree-select-item"]')?.dataset.id ?? tabbableId.value
  const at = list.findIndex((n) => n.item.id === id)
  const node = list[at]
  if (!node) return
  const isExpanded = openIds.value.has(node.item.id)
  const rtl = isRtl(els.get(node.item.id))
  const key = rtl && e.key === 'ArrowLeft' ? 'ArrowRight' : rtl && e.key === 'ArrowRight' ? 'ArrowLeft' : e.key
  switch (key) {
    case 'ArrowDown':
      focusRow(list[Math.min(at + 1, list.length - 1)]?.item.id)
      break
    case 'ArrowUp':
      if (at === 0) searchInput.value?.focus()
      else focusRow(list[at - 1]?.item.id)
      break
    case 'Home':
      focusRow(list[0]?.item.id)
      break
    case 'End':
      focusRow(list[list.length - 1]?.item.id)
      break
    case 'ArrowRight':
      if (node.hasChildren && !isExpanded) toggle(node)
      else if (list[at + 1]?.parentId === node.item.id) focusRow(list[at + 1]?.item.id)
      break
    case 'ArrowLeft':
      if (node.hasChildren && isExpanded && !node.item.disabled) setExpanded(node.item.id, false)
      else focusRow(node.parentId)
      break
    case 'Enter':
    case ' ':
      activate(node)
      break
    default:
      if (!printable(e)) return
      typeAhead(e.key, at)
  }
  e.preventDefault()
}

function onSearchKeydown(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return
  if (e.key === 'ArrowDown' || e.key === 'Enter') focusRow(tabbableId.value)
  else if (e.key === 'ArrowUp') focusRow(rows.value[rows.value.length - 1]?.item.id)
  else return
  e.preventDefault()
}

// The popup is portalled, so Tab past its last control has to go on from the trigger. Captured, because reka-ui's
// focus loop would otherwise wrap and cancel the key first.
function onContentKeydown(e: KeyboardEvent) {
  if (e.key !== 'Tab') return
  const inTree = !!treeEl.value?.contains(e.target as Node)
  const leaving = e.shiftKey ? !searchInput.value || e.target === searchInput.value : inTree || !rows.value.length
  if (!leaving) return
  e.stopPropagation()
  if (e.shiftKey) e.preventDefault()
  else tabbedOut = true
  trigger.value?.focus()
  setOpen(false)
}

function onTriggerKeydown(e: KeyboardEvent) {
  if (locked.value) return
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') setOpen(true)
  else if (printable(e) && props.searchable) {
    query.value = e.key
    setOpen(true)
  } else return
  e.preventDefault()
}

const initial = clean(props.modelValue ?? props.defaultValue)
useFormReset(
  root,
  (target) => {
    const next = target ? clean(target.value) : initial
    if (next.join('\u0000') !== model.value.value.join('\u0000')) model.set(next)
  },
  bound,
)
const requiredInput = ref<HTMLInputElement>()
useNativeValidation(requiredInput)

function checkContract() {
  checkNodeIds('TreeSelect', props.items)
}
// The trigger's own text is the value or the placeholder, which is not a name.
onMounted(async () => {
  await nextTick()
  const labelled = [...(trigger.value?.labels ?? [])].some((l) => l.textContent?.trim())
  if (!authorLabel.value && !authorLabelledby.value && !labelled) {
    violation('TreeSelect', 'requires-accessible-name', 'needs an accessible name for its trigger. Wrap it in `Field` with a `label`, wrap it in a `<label>`, or set `aria-label` / `aria-labelledby`. The value or placeholder is not a name.')
  }
  checkContract()
})
watch(() => props.items, checkContract, { flush: 'post' })

const triggerClasses = computed(() =>
  cn(
    treeSelectTriggerVariants({ size: normalizeFieldSize(props.size), variant: normalizeVariant(props.variant), shape: normalizeShape(props.shape), status: status.value }),
    props.clearable && values.value.length > 0 && 'pe-14',
  ),
)
const indent = (level: number) => `${level - 1 + 0.25}rem`
</script>

<template>
  <div
    ref="root"
    data-slot="tree-select"
    :data-state="isOpen ? 'open' : 'closed'"
    :data-disabled="control.disabled.value ? '' : undefined"
    :class="cn('relative w-full', props.class)"
  >
    <span v-if="authorLabel && !authorLabelledby" :id="nameId" class="sr-only">{{ authorLabel }}</span>
    <span v-if="control.required.value" :id="requiredId" data-slot="tree-select-required-text" class="sr-only">{{ labels.required }}</span>
    <PopoverRoot :open="isOpen" @update:open="setOpen">
      <div class="relative">
        <PopoverTrigger as-child>
          <button
            ref="triggerRef"
            data-slot="tree-select-trigger"
            type="button"
            :id="triggerId"
            :disabled="control.disabled.value"
            :data-readonly="readonly || undefined"
            :aria-invalid="control.invalid.value ? 'true' : undefined"
            v-bind="$attrs"
            :aria-describedby="describedBy"
            :aria-label="undefined"
            :aria-labelledby="triggerLabelledby"
            :class="triggerClasses"
            @keydown="onTriggerKeydown"
          >
            <span :id="valueId" data-slot="tree-select-value" class="flex min-w-0 flex-1 flex-wrap items-center gap-1">
              <span v-if="!values.length" data-slot="tree-select-placeholder" class="truncate text-muted-foreground">{{ placeholderText }}</span>
              <span v-else-if="!multiple" class="truncate">{{ labelOf(values[0]!) }}</span>
              <template v-else>
                <span
                  v-for="id in chips"
                  :key="id"
                  data-slot="tree-select-chip"
                  class="inline-flex max-w-40 items-center rounded-sm bg-secondary px-1.5 py-0.5 text-xs font-medium text-secondary-foreground forced-colors:border"
                ><span class="truncate">{{ labelOf(id) }}</span></span>
                <span
                  v-if="hiddenCount > 0"
                  data-slot="tree-select-overflow"
                  class="inline-flex items-center rounded-sm bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground forced-colors:border"
                >{{ fillTemplate(labels.more, { count: hiddenCount }, config.locale) }}</span>
              </template>
            </span>
            <FieldStatusIcon :status="status" :id="statusId" class="relative end-auto top-auto shrink-0 translate-y-0" />
            <Icon :icon="faChevronDown" size="sm" class="text-muted-foreground transition-transform motion-reduce:transition-none" :class="isOpen && 'rotate-180'" />
          </button>
        </PopoverTrigger>
        <button
          v-if="clearable && values.length && !locked"
          data-slot="tree-select-clear"
          type="button"
          :aria-label="labels.clearSelection"
          :class="['absolute end-8 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground pointer-coarse:size-8', focusRing]"
          @click="clear"
        >
          <Icon :icon="faXmark" size="xs" />
        </button>
      </div>
      <PopoverPortal>
        <PopoverContent
          data-slot="tree-select-content"
          side="bottom"
          align="start"
          :dir="contentDir"
          :side-offset="4"
          :aria-label="labels.options"
          :class="
            cn(
              floatingSurface,
              'w-(--reka-popover-trigger-width) max-w-(--reka-popover-content-available-width) min-w-64 overflow-hidden p-1',
              'data-[state=open]:animate-ds-pop-in data-[state=closed]:animate-ds-pop-out',
            )
          "
          @open-auto-focus="onOpenAutoFocus"
          @close-auto-focus="onCloseAutoFocus"
          @keydown.capture="onContentKeydown"
        >
          <div v-if="searchable" data-slot="tree-select-search" class="relative mb-1">
            <Icon :icon="faMagnifyingGlass" size="sm" class="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              ref="searchInput"
              v-model="query"
              data-slot="tree-select-search-input"
              type="text"
              autocomplete="off"
              :placeholder="searchText"
              :aria-label="searchText"
              class="h-8 w-full rounded-sm border border-input bg-transparent pe-2 ps-8 text-md placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-hidden md:text-sm pointer-coarse:h-11"
              @keydown="onSearchKeydown"
            />
          </div>
          <div data-slot="tree-select-status" role="status" class="sr-only">{{ announcement }}</div>
          <ul
            v-if="rows.length"
            ref="treeEl"
            data-slot="tree-select-tree"
            role="tree"
            :aria-label="labels.options"
            :aria-multiselectable="multiple ? 'true' : undefined"
            class="flex max-h-72 flex-col overflow-y-auto p-0.5 text-sm"
            :class="!virtual && 'gap-0.5'"
            @keydown="onTreeKeydown"
            @scroll.passive="virtual && windowed.read()"
          >
            <template v-for="part in windowed.parts.value" :key="part.key">
            <li v-if="'gap' in part" data-slot="tree-select-gap" role="none" aria-hidden="true" class="shrink-0" :style="{ height: `${part.gap}px` }" />
            <li
              v-else
              v-for="node in [part.row]"
              :key="node.item.id"
              :ref="(el) => setEl(node.item.id, el)"
              data-slot="tree-select-item"
              role="treeitem"
              :data-id="node.item.id"
              :aria-level="node.level"
              :aria-posinset="node.posinset"
              :aria-setsize="node.setsize"
              :aria-expanded="node.hasChildren ? (openIds.has(node.item.id) ? 'true' : 'false') : undefined"
              :aria-selected="!multiple && hasState(node) ? (picked.has(node.item.id) ? 'true' : 'false') : undefined"
              :aria-checked="multiple && hasState(node) ? ARIA_CHECKED[stateOf(node)] : undefined"
              :aria-disabled="node.item.disabled ? 'true' : undefined"
              :aria-busy="node.item.loading ? 'true' : undefined"
              :tabindex="tabbableId === node.item.id ? 0 : -1"
              :style="{ paddingInlineStart: indent(node.level), height: virtual ? `${windowed.height.value}px` : undefined }"
              :class="
                cn(
                  treeItemVariants(),
                  'min-h-6 select-none pointer-coarse:min-h-11',
                  virtual && 'shrink-0',
                  focusRing,
                  !multiple && picked.has(node.item.id) && 'bg-accent font-medium text-accent-foreground forced-colors:outline-2',
                  node.item.disabled && 'cursor-not-allowed opacity-50',
                )
              "
              @click="activate(node)"
              @focus="activeId = node.item.id"
            >
              <span
                data-slot="tree-select-toggle"
                aria-hidden="true"
                class="-my-1 flex size-6 shrink-0 items-center justify-center text-muted-foreground"
                @click.stop="toggle(node)"
              >
                <span v-if="node.item.loading" data-slot="tree-select-spinner" class="size-3 rounded-full border-2 border-current border-e-transparent motion-safe:animate-spin" />
                <Icon v-else-if="node.hasChildren" :icon="faChevronRight" size="xs" :class="cn('transition-transform motion-reduce:transition-none', openIds.has(node.item.id) ? 'rotate-90' : 'rtl:rotate-180')" />
              </span>
              <span v-if="multiple && hasState(node)" data-slot="tree-select-checkbox" aria-hidden="true" :data-state="stateOf(node)" :class="treeCheckboxVariants({ state: stateOf(node) })">
                <Icon v-if="stateOf(node) === 'checked'" :icon="faCheck" size="xs" class="size-2.5" />
                <Icon v-else-if="stateOf(node) === 'indeterminate'" :icon="faMinus" size="xs" class="size-2.5" />
              </span>
              <slot name="item" :item="node.item" :level="node.level" :expanded="openIds.has(node.item.id)" :selected="picked.has(node.item.id)" :state="stateOf(node)">
                <Icon v-if="node.item.icon" :icon="node.item.icon" class="text-muted-foreground" />
                <span data-slot="tree-select-label" class="min-w-0 truncate">{{ node.item.label }}</span>
              </slot>
              <Icon v-if="!multiple && picked.has(node.item.id)" :icon="faCheck" size="sm" class="ms-auto shrink-0" />
            </li>
            </template>
          </ul>
          <div v-else data-slot="tree-select-empty" aria-hidden="true" class="px-2 py-3 text-center text-sm text-muted-foreground">
            <slot name="empty">{{ emptyMessage }}</slot>
          </div>
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>

    <input
      v-if="control.required.value && !values.length"
      ref="requiredInput"
      data-slot="tree-select-required"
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
      <input v-for="id in values" :key="id" data-slot="tree-select-input" type="hidden" :name="name" :value="id" :disabled="control.disabled.value" />
    </template>
  </div>
</template>
