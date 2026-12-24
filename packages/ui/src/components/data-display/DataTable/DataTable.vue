<script setup lang="ts" generic="T">
import { computed, getCurrentInstance, nextTick, onBeforeUpdate, provide, ref, useId, useSlots, watch, watchPostEffect } from 'vue'
import { useDateLocale } from '../_shared/dateLocale'
import { fillTemplate, mergeLabels, pluralText } from '../../../lib/plural'
import { useConfig, useConfigLabels, useConfigText } from '../../layout/ConfigProvider/config'
import { requireOneOf, violation } from '../../../lib/contract'
import { cn } from '../../../lib/cn'
import type { BaseProps } from '../../../lib/types'
import Button from '../../primitives/Button/Button.vue'
import Table from '../Table/Table.vue'
import TableBody from '../Table/TableBody.vue'
import TableCaption from '../Table/TableCaption.vue'
import TableCell from '../Table/TableCell.vue'
import TableEmpty from '../Table/TableEmpty.vue'
import TableFooter from '../Table/TableFooter.vue'
import TableHead from '../Table/TableHead.vue'
import TableHeader from '../Table/TableHeader.vue'
import TableRow from '../Table/TableRow.vue'
import { tableNamedByOwnerKey } from '../Table/context'
import type { TableDensity } from '../Table/variants'
import { hasText, useMountedCheck } from '../_shared/contract'
import { useWindowedList } from '../_shared/useWindowedList'
import SortHeaderButton from './SortHeaderButton.vue'
import TableCardControls from './TableCardControls.vue'
import DataTableRow, { type DataTableEntry, type DataTableRowApi } from './DataTableRow'
import { DATA_TABLE_LABELS } from './labels'
import { orderPinned } from './pinned'
import { usePinnedColumns } from './usePinnedColumns'
import { tableCheckboxClasses } from './selectStyles'
import { isMissing, nextSort, sortRows } from './sort'
import type { DataTableCellSlotProps, DataTableColumn, DataTableProps, RowId, SortState } from './types'

const props = withDefaults(defineProps<DataTableProps<T>>(), {
  selectable: false,
  loading: false,
  emptyText: undefined,
  nullText: '–',
  rowClickable: false,
  density: 'default',
  size: 'md',
  variant: 'default',
  striped: false,
  bordered: false,
  layout: 'table',
  stickyHeader: false,
  manualSort: false,
  manualPagination: false,
  cardControls: true,
  cardSortControl: 'select',
  sortByLabel: undefined,
  sortDirectionLabel: undefined,
  sortDefaultLabel: undefined,
  sortAscendingLabel: undefined,
  sortDescendingLabel: undefined,
  selectAllLabel: undefined,
  windowAfter: Infinity,
  selectAllMatching: false,
})
const builtIn = useConfigText('dataTable', props, { emptyText: 'No results', sortByLabel: 'Sort by', sortDirectionLabel: 'Sort direction', sortDefaultLabel: 'Default order', sortAscendingLabel: 'Ascending', sortDescendingLabel: 'Descending', selectAllLabel: 'Select all' })

const emit = defineEmits<{ 'row-click': [row: T, event: MouseEvent | KeyboardEvent]; 'row-activate': [row: T, key: RowId] }>()

const sort = defineModel<SortState | null>('sort', { default: null })
const selected = defineModel<RowId[]>('selected', { default: () => [] })
const page = defineModel<number>('page', { default: 1 })
const activeKey = defineModel<RowId | null>('activeKey')
const expanded = defineModel<RowId[]>('expanded', { default: () => [] })
const hidden = defineModel<string[]>('hidden', { default: () => [] })
/** Every matching row is selected, on all pages (`selectAllMatching`). With `manualPagination` the app reads this. */
const allMatching = defineModel<boolean>('allMatching', { default: false })

defineSlots<{
  [K: `cell-${string}`]: (props: DataTableCellSlotProps<T>) => unknown
  [K: `header-${string}`]: (props: { column: DataTableColumn<T> }) => unknown
  cell?: (props: DataTableCellSlotProps<T>) => unknown
  empty?: () => unknown
  /** Detail row under an expanded row. Providing it adds the toggle column. */
  expanded?: (props: { row: T; index: number }) => unknown
  footer?: () => unknown
}>()

type Entry = DataTableEntry<T>

const INTERACTIVE = 'a,button,input,select,textarea,label,[data-no-row-click]'
const KEY_IGNORED = 'a,button,input,select,textarea,[contenteditable]:not([contenteditable=false]),[role=button],[role=textbox],[tabindex]'
const NAV_KEYS = ['ArrowDown', 'ArrowUp', 'Home', 'End']

function readValue(row: T, column: DataTableColumn<T> | undefined, key: string): unknown {
  if (column?.accessor) return column.accessor(row)
  return row === null || row === undefined ? undefined : (row as Record<string, unknown>)[key]
}

function rawRowId(row: T, index: number): unknown {
  const rk = props.rowKey ?? 'id'
  return typeof rk === 'function' ? rk(row, index) : readValue(row, undefined, String(rk))
}
function rowId(row: T, index: number): RowId {
  const raw = rawRowId(row, index)
  return typeof raw === 'string' || typeof raw === 'number' ? raw : index
}

// ---- contract: the table is named, has columns with unique keys, and (when selectable) rows with unique ids
const slots = useSlots()
const configured = useConfigLabels('dataTable', DATA_TABLE_LABELS, ['pageSelected'])
const labels = computed(() => mergeLabels(configured.value, props.labels, ['pageSelected']))
// The inner Table would report the same missing name; this component reports it with its own props.
provide(tableNamedByOwnerKey, true)
function checkContract() {
  requireOneOf('DataTable', { caption: props.caption, label: props.label }, 'Name the table so assistive technology can announce it, e.g. `label="Open invoices"`.')
  const columns = props.columns
  if (!Array.isArray(columns) || columns.length === 0) {
    violation('DataTable', 'requires-columns', 'requires a non-empty `columns` array. Pass `{ key, header }` for each column.')
  } else {
    const keys = new Set<string>()
    for (const column of columns) {
      if (!hasText(column?.key)) {
        violation('DataTable', 'requires-column-key', 'every column needs a non-empty string `key`.')
        continue
      }
      if (keys.has(column.key)) violation('DataTable', 'unique-column-keys', `column keys must be unique, but "${column.key}" appears more than once. Rename one of them.`)
      keys.add(column.key)
      if (!hasText(column.header) && !slots[`header-${column.key}`]) {
        violation('DataTable', 'requires-column-header', `column "${column.key}" needs a \`header\` text (or a \`header-${column.key}\` slot) so its cells have a name.`)
      }
    }
  }
  const rk = props.rowKey
  if (rk !== undefined && typeof rk !== 'function' && !hasText(rk) && typeof rk !== 'number') {
    violation('DataTable', 'invalid-rowKey', 'needs `rowKey` to be a property name of the rows or a function returning a string or number.')
  }
  if (props.manualPagination && !props.loading && knownTotal.value === undefined) {
    violation('DataTable', 'requires-totalRows', 'with `manualPagination` needs `totalRows`, the number of rows on the server, for the pager.')
  }
  // Selection stores row ids, so a missing or repeated id would select the wrong rows without any sign of it.
  if (!(props.selectable || slots.expanded) || !Array.isArray(props.rows)) return
  const reason = props.selectable ? '`selectable`' : 'an `expanded` slot'
  const together = props.selectable ? 'selected' : 'opened'
  const seen = new Set<unknown>()
  props.rows.forEach((row, index) => {
    const raw = rawRowId(row, index)
    if (typeof raw !== 'string' && typeof raw !== 'number') {
      violation('DataTable', 'requires-row-id', `with ${reason}, row ${index + 1} has no string or number id. Give rows an \`id\` or pass \`rowKey\` (a property name or a function).`)
    }
    if (seen.has(raw)) violation('DataTable', 'unique-row-ids', `with ${reason}, row ids must be unique, but "${String(raw)}" appears more than once: those rows would be ${together} together. Fix \`rowKey\`.`)
    seen.add(raw)
  })
}
useMountedCheck(checkContract, [() => props.rows, () => props.rows?.length, () => props.columns, () => props.selectable, () => props.rowKey, () => props.loading, () => props.manualPagination, () => props.totalRows])

const safeRows = computed<T[]>(() => (Array.isArray(props.rows) ? props.rows : []))
const safeColumns = computed(() => (Array.isArray(props.columns) ? props.columns : []))
// Cards stack every column, so pinning (and its column order) applies to the table layout only.
const pinning = computed(() => props.layout !== 'cards')
const shownColumns = computed(() => {
  const list = safeColumns.value.filter((c) => !hidden.value.includes(c.key))
  return pinning.value ? orderPinned(list) : list
})

const sortedRows = computed(() => {
  const s = props.manualSort ? null : sort.value
  const col = s ? safeColumns.value.find((c) => c.key === s.key) : undefined
  const indexed = safeRows.value.map((row, index) => ({ row, index }))
  return sortRows(indexed, s, (e, key) => readValue(e.row, col, key))
})

const pageSizeN = computed(() => {
  const n = Math.floor(Number(props.pageSize))
  return Number.isFinite(n) && n > 0 ? n : 0
})
const knownTotal = computed(() => {
  const n = Math.floor(Number(props.totalRows))
  return props.totalRows !== undefined && Number.isFinite(n) && n >= 0 ? n : undefined
})
const total = computed(() => (props.manualPagination ? (knownTotal.value ?? safeRows.value.length) : safeRows.value.length))
const paginated = computed(() => pageSizeN.value > 0)
const pageCount = computed(() => (paginated.value ? Math.max(1, Math.ceil(total.value / pageSizeN.value)) : 1))
// While loading (or before the server sent a total) the row count says nothing about which pages exist.
const pageUnknown = computed(() => props.loading || (props.manualPagination && knownTotal.value === undefined))
const currentPage = computed(() => {
  const p = Math.floor(Number(page.value))
  const n = Math.max(1, Number.isFinite(p) ? p : 1)
  return pageUnknown.value ? n : Math.min(pageCount.value, n)
})

watch(
  [() => paginated.value, pageCount, page, pageUnknown],
  () => {
    if (paginated.value && !pageUnknown.value && page.value !== currentPage.value) page.value = currentPage.value
  },
  { immediate: true },
)

const range = computed(() => {
  if (!paginated.value) return { start: 0, end: total.value }
  const start = (currentPage.value - 1) * pageSizeN.value
  return { start, end: Math.min(total.value, start + pageSizeN.value) }
})

const pageEntries = computed<Entry[]>(() => {
  const used = new Set<string>()
  const cols = shownColumns.value
  const visible = props.manualPagination ? sortedRows.value : sortedRows.value.slice(range.value.start, range.value.end)
  return visible.map(({ row, index }) => {
    const id = rowId(row, index)
    let renderKey = `${typeof id}:${id}`
    for (let n = 1; used.has(renderKey); n++) renderKey = `${typeof id}:${id}#${n}`
    used.add(renderKey)
    return { row, index, id, renderKey, cells: cols.map((column) => ({ column, value: readValue(row, column, column.key) })) }
  })
})

const colCount = computed(() => shownColumns.value.length + (props.selectable ? 1 : 0) + (slots.expanded ? 1 : 0))
const skeletonRows = computed(() => {
  const n = Math.floor(Number(props.loadingRows ?? (pageSizeN.value || 5)))
  return Array.from({ length: Number.isFinite(n) && n > 0 ? n : 5 }, (_, i) => i)
})
const showEmpty = computed(() => !props.loading && safeRows.value.length === 0)
const showPager = computed(() => paginated.value && total.value > 0 && (props.manualPagination || !props.loading))

// ---- sorting
function direction(column: DataTableColumn<T>): 'asc' | 'desc' | null {
  return sort.value && sort.value.key === column.key ? sort.value.direction : null
}
function ariaSort(column: DataTableColumn<T>) {
  const d = direction(column)
  // Only the sorted column carries aria-sort; `aria-sort="none"` on the others is noise.
  return d === 'asc' ? 'ascending' : d === 'desc' ? 'descending' : undefined
}
const sortAnnouncement = computed(() => {
  const s = sort.value
  const col = s ? safeColumns.value.find((c) => c.key === s.key) : undefined
  return s && col ? fillTemplate(s.direction === 'asc' ? labels.value.sortedAscending : labels.value.sortedDescending, { column: col.header }) : ''
})
function toggleSort(column: DataTableColumn<T>) {
  sort.value = nextSort(sort.value, column.key)
}

// ---- selection
const selectedSet = computed(() => new Set(selected.value))
// The server holds the other pages, so only the flag can say that their rows are selected.
const serverAll = computed(() => props.selectAllMatching && props.manualPagination && allMatching.value)
const isSelected = (id: RowId) => serverAll.value || selectedSet.value.has(id)
const pageIds = computed(() => pageEntries.value.map((e) => e.id))
const pageSelectedCount = computed(() => pageIds.value.filter(isSelected).length)
const allOnPage = computed(() => pageIds.value.length > 0 && pageSelectedCount.value === pageIds.value.length)
const someOnPage = computed(() => pageSelectedCount.value > 0 && !allOnPage.value)

const headerCheckbox = ref<HTMLInputElement | null>(null)
watchPostEffect(() => {
  if (headerCheckbox.value) headerCheckbox.value.indeterminate = someOnPage.value
})

async function resync(el: HTMLInputElement, checked: () => boolean) {
  await nextTick()
  el.checked = checked()
}

function toggleAll(event: Event) {
  const el = event.target as HTMLInputElement
  const ids = new Set(pageIds.value)
  const current = selected.value
  const next = allOnPage.value
    ? current.filter((id) => !ids.has(id))
    : [...current, ...pageIds.value.filter((id) => !selectedSet.value.has(id))]
  if (allOnPage.value) allMatching.value = false
  selected.value = next
  void resync(el, () => allOnPage.value)
}

function toggleRow(entry: Entry, event: Event) {
  const el = event.target as HTMLInputElement
  // Read before the writes: a bound model changes only after the parent renders.
  const wasSelected = isSelected(entry.id)
  if (serverAll.value) selected.value = pageIds.value.filter((id) => id !== entry.id)
  else {
    selected.value = selectedSet.value.has(entry.id)
      ? selected.value.filter((id) => id !== entry.id)
      : [...selected.value, entry.id]
  }
  if (wasSelected) allMatching.value = false
  void resync(el, () => isSelected(entry.id))
}

// A new total means a new result on the server. No total while a request runs says nothing.
let lastTotal: number | undefined
watch(
  () => (props.loading ? undefined : knownTotal.value),
  (next) => {
    if (next === undefined) return
    if (lastTotal !== undefined && next !== lastTotal && serverAll.value) allMatching.value = false
    lastTotal = next
  },
  { immediate: true },
)

// ---- select all matching: offered once the page is selected and there are more pages
const matchingIds = computed(() => (props.selectAllMatching && !props.manualPagination ? sortedRows.value.map((e) => rowId(e.row, e.index)) : []))
const everyMatching = computed(() => serverAll.value || (matchingIds.value.length > 0 && matchingIds.value.every((id) => selectedSet.value.has(id))))
const showMatching = computed(
  () => props.selectable && props.selectAllMatching && !props.loading && total.value > pageIds.value.length && (allOnPage.value || everyMatching.value),
)
function selectMatching() {
  if (!props.manualPagination) selected.value = [...new Set([...selected.value, ...matchingIds.value])]
  allMatching.value = true
}
function clearSelection() {
  selected.value = []
  allMatching.value = false
}

// ---- expansion
const uid = useId()
const expandedSet = computed(() => new Set(expanded.value))
function toggleExpanded(entry: Entry) {
  expanded.value = expandedSet.value.has(entry.id) ? expanded.value.filter((id) => id !== entry.id) : [...expanded.value, entry.id]
}

// ---- pager
function goTo(p: number) {
  page.value = Math.min(pageCount.value, Math.max(1, p))
}
const config = useConfig()
// Counts are grouped only for a locale the app chose; without one they are plain digits.
function formatCounts(template: string, values: Record<string, number>): string {
  const locale = props.locale ?? config.value.locale
  if (locale) {
    try {
      return fillTemplate(template, values, locale)
    } catch {
      /* an invalid locale falls back to plain digits */
    }
  }
  return fillTemplate(template, Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v)])))
}

// ---- row interaction
// Unbound `activeKey` leaves the table exactly as before; a bound one (even `null`) turns on the active row and its keyboard model.
const instance = getCurrentInstance()
const isBound = () => {
  const vp = instance?.vnode.props
  return !!vp && ('activeKey' in vp || 'active-key' in vp || 'onUpdate:activeKey' in vp || 'onUpdate:active-key' in vp)
}
const navigable = ref(isBound())
onBeforeUpdate(() => {
  navigable.value = isBound()
})
const activeIndex = computed(() => (navigable.value ? pageEntries.value.findIndex((e) => e.id === activeKey.value) : -1))
const tabStopIndex = computed(() => (activeIndex.value >= 0 ? activeIndex.value : 0))

// True while an in-table interaction (click, keyboard) is changing the active row, so the follow-up scroll is ours to do.
let interacted = false
function setActive(id: Entry['id']) {
  if (activeKey.value !== id) interacted = true
  activeKey.value = id
}
function activate(entry: Entry) {
  setActive(entry.id)
  emit('row-activate', entry.row, entry.id)
}
function onRowClick(entry: Entry, event: MouseEvent) {
  if (!props.rowClickable && !navigable.value) return
  const target = event.target as Element | null
  const hit = target?.closest?.(INTERACTIVE)
  if (hit && (event.currentTarget as Element).contains(hit)) return
  if (navigable.value) activate(entry)
  if (props.rowClickable) emit('row-click', entry.row, event)
}
async function moveActive(entries: Entry[], to: number, body: Element | null) {
  setActive(entries[to]!.id)
  await nextTick()
  const row = body?.querySelector<HTMLElement>('[data-active]')
  row?.focus()
}
function onNavKeydown(entry: Entry, position: number, event: KeyboardEvent): boolean {
  const target = event.target as Element
  const inner = target.closest(KEY_IGNORED)
  if (inner && inner !== event.currentTarget) return false
  if (event.altKey || event.ctrlKey || event.metaKey) return false
  const entries = pageEntries.value
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    activate(entry)
    return true
  }
  if (!NAV_KEYS.includes(event.key)) return false
  event.preventDefault()
  const last = entries.length - 1
  const to = event.key === 'Home' ? 0 : event.key === 'End' ? last : Math.min(last, Math.max(0, position + (event.key === 'ArrowDown' ? 1 : -1)))
  void moveActive(entries, to, (event.currentTarget as Element).parentElement)
  return true
}
function onRowKeydown(entry: Entry, position: number, event: KeyboardEvent) {
  if (navigable.value && onNavKeydown(entry, position, event)) {
    if ((event.key === 'Enter' || event.key === ' ') && props.rowClickable && event.target === event.currentTarget) emit('row-click', entry.row, event)
    return
  }
  if (!props.rowClickable || event.target !== event.currentTarget) return
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    emit('row-click', entry.row, event)
  }
}
const rootEl = ref<HTMLElement | null>(null)
// Scroll the active row into view after an in-table click or key press, or when a parent changes it while focus is inside the table. A parent-driven change with focus elsewhere must not scroll the page.
watch(activeKey, async () => {
  const own = interacted || !!rootEl.value?.contains(document.activeElement)
  interacted = false
  await nextTick()
  if (own && activeIndex.value >= 0) rootEl.value?.querySelector<HTMLElement>('[data-active]')?.scrollIntoView?.({ block: 'nearest' })
})
// The expander and checkbox columns come before a pinned-start column, so they are pinned with it.
const pins = usePinnedColumns({
  root: rootEl,
  columns: () => {
    const sideOf = (c: DataTableColumn<T>) => (pinning.value && (c.pinned === 'start' || c.pinned === 'end') ? c.pinned : undefined)
    const data = shownColumns.value.map((c) => ({ key: c.key, side: sideOf(c) }))
    const side = data.some((c) => c.side === 'start') ? ('start' as const) : undefined
    return [...(slots.expanded ? [{ key: '__expand', side }] : []), ...(props.selectable ? [{ key: '__select', side }] : []), ...data]
  },
  variant: () => props.variant,
  striped: () => props.striped,
})
// ---- windowing: a long page keeps the rows in view, and the focused row, in the DOM
const focusedRow = ref(-1)
function onFocusin(event: FocusEvent) {
  pins.reveal(event)
  const row = (event.target as Element).closest?.('[data-index]')
  focusedRow.value = row ? Number(row.getAttribute('data-index')) : -1
}
const win = useWindowedList({
  count: () => (props.loading ? 0 : pageEntries.value.length),
  windowAfter: () => (slots.expanded || props.layout === 'cards' ? undefined : props.windowAfter),
  estimate: () => (props.density === 'compact' ? 33 : props.density === 'comfortable' ? 53 : 45),
  keep: () => (navigable.value ? tabStopIndex.value : focusedRow.value),
  scroller: () => rootEl.value?.querySelector<HTMLElement>('[data-slot=table-container]'),
  data: () => [sort.value, currentPage.value, props.rows],
})
const bodyRows = computed(() => {
  const windowedRows = win.rows.value
  if (!windowedRows) return pageEntries.value.map((entry, position) => ({ entry, position, spacers: undefined as number[] | undefined, after: 0 }))
  return windowedRows.map(({ index, before, after }, i) => {
    let spacers = before > 0 ? [before] : []
    // Zebra stripes count rows, so the spacers keep the parity the left out rows had.
    if (i === 0 && before > 0 && index % 2 === 0) spacers = [before, 0]
    return { entry: pageEntries.value[index]!, position: index, spacers, after }
  })
})

function headStyle(column: DataTableColumn<T>) {
  const pin = pins.head(column.key)
  const width = column.width ? { width: column.width } : undefined
  return pin ? { ...width, ...pin.bind.style } : width
}
const dateLocale = useDateLocale(props)
function formatDate(date: Date): string {
  try {
    return date.toLocaleDateString(dateLocale.locale.value, { timeZone: dateLocale.timeZone.value })
  } catch {
    return date.toISOString().slice(0, 10)
  }
}
const OBJECT_TEXT_MAX = 80
// Plain objects and arrays are shown as JSON, never "[object Object]". Use the `cell` slot for a real rendering.
function formatObject(value: object): string {
  let text: string | undefined
  try {
    text = JSON.stringify(value)
  } catch {
    text = undefined
  }
  if (text === undefined) return props.nullText
  return text.length > OBJECT_TEXT_MAX ? `${text.slice(0, OBJECT_TEXT_MAX - 1)}…` : text
}

function format(value: unknown): string {
  if (value === null || value === undefined) return props.nullText
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? props.nullText : formatDate(value)
  if (typeof value === 'function') return props.nullText
  if (typeof value === 'object') return formatObject(value as object)
  return String(value)
}

/** Name used by the row checkbox: the row-header cell when a column has `rowHeader`, else the row position. */
function rowLabel(entry: Entry, position: number): string {
  // A hidden row header column still names its row.
  const column = safeColumns.value.find((c) => c.rowHeader)
  const text = column ? format(readValue(entry.row, column, column.key)) : ''
  return text && text !== props.nullText ? text : fillTemplate(labels.value.row, { row: String(range.value.start + position + 1) })
}
const PHYSICAL = { left: 'left', center: 'center', right: 'right', start: 'left', end: 'right' } as const
function alignOf(column: DataTableColumn<T>) {
  const align = column.align ?? (column.numeric ? 'right' : undefined)
  return align === undefined ? undefined : PHYSICAL[align]
}
const isNumeric = (column: DataTableColumn<T>) => !!column.numeric || alignOf(column) === 'right'

// Row header cells (`th scope=row`) keep their own padding; comfortable density and the cards layout adjust it.
const rowHeaderClasses = computed(() =>
  cn(
    // The compact density rules on the table group outrank plain utilities, so the row header restates its own height.
    'h-auto group-data-[density=compact]/table:h-auto p-3 font-medium whitespace-normal text-foreground',
    props.density === 'comfortable' && 'p-4',
    props.layout === 'cards' && 'max-sm:p-0 max-sm:pb-2 max-sm:text-base max-sm:group-data-[density=compact]/table:px-0',
  ),
)
// A column flagged `actions` has no "Header:" label in a card; its controls close the card.
const ACTIONS_CARD_CLASSES = 'max-sm:justify-end max-sm:border-t max-sm:border-border max-sm:mt-1.5 max-sm:pt-2.5'
const cellLabel = (column: DataTableColumn<T>) => (column.actions && props.layout === 'cards' ? undefined : column.header)
const cellExtra = (column: DataTableColumn<T>) => (column.actions && props.layout === 'cards' ? ACTIONS_CARD_CLASSES : undefined)
const selectCellClasses = computed(() => cn('w-10', props.layout === 'cards' && 'max-sm:w-auto'))
// ---- rows
const rowApi: DataTableRowApi = {
  checkboxName: (entry, position) => fillTemplate(labels.value.selectRow, { row: rowLabel(entry as Entry, position) }),
  selectLabel: () => labels.value.select,
  selectCellClass: () => selectCellClasses.value,
  headerClass: () => rowHeaderClasses.value,
  cellLabel: (column) => cellLabel(column as DataTableColumn<T>),
  cellExtra: (column) => cellExtra(column as DataTableColumn<T>),
  alignOf: (column) => alignOf(column as DataTableColumn<T>),
  isNumeric: (column) => isNumeric(column as DataTableColumn<T>),
  format,
  onClick: (entry, event) => onRowClick(entry as Entry, event),
  onKeydown: (entry, position, event) => onRowKeydown(entry as Entry, position, event),
  onToggle: (entry, event) => toggleRow(entry as Entry, event),
  expandName: (entry, position) => fillTemplate(labels.value.rowDetails, { row: rowLabel(entry as Entry, position) }),
  expandLabel: () => labels.value.detailsColumn,
  detailId: (entry) => `${uid}-detail-${entry.index}`,
  colCount: () => colCount.value,
  onExpand: (entry) => toggleExpanded(entry as Entry),
  pin: (key) => pins.body(key),
}
// Rows are skipped when their props are equal, which misses parent values a slot captured without reactivity (a `v-for`
// variable). Vue marks such slots as not stable (`_` other than 1): then every parent render re-renders every row.
let revision = 0
onBeforeUpdate(() => {
  const stable = (slots as { _?: number })._ === 1 || !Object.keys(slots).some((name) => name === 'cell' || name === 'expanded' || name.startsWith('cell-'))
  if (!stable) revision++
})
const rowRevision = () => revision

// ---- cards layout: below `sm` the header row is hidden, so the same sort and select-all state is offered as visible controls
const cardSortOptions = computed(() => shownColumns.value.filter((c) => c.sortable && hasText(c.header)).map((c) => ({ key: c.key, label: c.header })))
const showCardControls = computed(() => props.layout === 'cards' && props.cardControls && (cardSortOptions.value.length > 0 || props.selectable))
const rootClasses = computed(() => cn('w-full space-y-3', props.class))
const checkboxClasses = tableCheckboxClasses
const rowClasses = computed(() =>
  props.rowClickable || navigable.value
    ? 'cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground data-active:inset-ring-2 data-active:inset-ring-primary forced-colors:data-active:outline-2 forced-colors:data-active:-outline-offset-2 forced-colors:focus-visible:-outline-offset-4'
    : undefined,
)
</script>

<template>
  <div ref="rootEl" data-slot="data-table" :class="rootClasses" @focusin="onFocusin" @scroll.capture.passive="win.onScroll">
    <TableCardControls
      v-if="showCardControls"
      v-model:sort="sort"
      :options="cardSortOptions"
      :selectable="selectable"
      :all-selected="allOnPage"
      :some-selected="someOnPage"
      :select-disabled="loading || pageIds.length === 0"
      :sort-control="cardSortControl"
      :sort-by-label="builtIn.sortByLabel"
      :sort-direction-label="builtIn.sortDirectionLabel"
      :sort-default-label="builtIn.sortDefaultLabel"
      :sort-ascending-label="builtIn.sortAscendingLabel"
      :sort-descending-label="builtIn.sortDescendingLabel"
      :select-all-label="builtIn.selectAllLabel"
      :no-matches-label="labels.noMatchingColumns"
      :announce="false"
      @select-all="toggleAll"
    />
    <Table
      :density="density"
      :size="size"
      :variant="variant"
      :layout="layout"
      :striped="striped"
      :bordered="bordered"
      :sticky-header="stickyHeader"
      :container-class="win.windowed.value ? cn('max-h-screen overflow-auto', containerClass) : containerClass"
      :class="tableClass"
      :aria-busy="loading ? 'true' : undefined"
      :aria-label="label"
      :label="label"
      :aria-rowcount="win.windowed.value ? pageEntries.length + 1 : undefined"
    >
      <TableCaption v-if="caption" hidden>{{ caption }}</TableCaption>
      <TableHeader>
        <TableRow class="hover:bg-transparent">
          <TableHead
            v-if="$slots.expanded"
            :class="cn('w-10', pins.head('__expand')?.class)"
            v-bind="pins.head('__expand')?.bind"
          >
            <span class="sr-only">{{ labels.detailsColumn }}</span>
          </TableHead>
          <TableHead
            v-if="selectable"
            :class="cn('w-10', pins.head('__select')?.class)"
            v-bind="pins.head('__select')?.bind"
          >
            <input
              ref="headerCheckbox"
              type="checkbox"
              data-slot="data-table-select-all"
              :aria-label="labels.selectAllRows"
              :class="checkboxClasses"
              :checked="allOnPage"
              :disabled="loading || pageIds.length === 0"
              @change="toggleAll"
            />
          </TableHead>
          <TableHead
            v-for="column in shownColumns"
            :key="column.key"
            :align="alignOf(column)"
            :class="pins.head(column.key) ? cn(column.class, pins.head(column.key)!.class) : column.class"
            :style="headStyle(column)"
            :data-pinned="pins.head(column.key)?.bind['data-pinned']"
            :aria-sort="column.sortable ? ariaSort(column) : undefined"
          >
            <SortHeaderButton
              v-if="column.sortable"
              :direction="direction(column)"
              :align="alignOf(column)"
              @click="toggleSort(column)"
            >
              <slot :name="`header-${column.key}`" :column="column">{{ column.header }}</slot>
            </SortHeaderButton>
            <slot v-else :name="`header-${column.key}`" :column="column">{{ column.header }}</slot>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <template v-if="loading">
          <TableRow v-for="n in skeletonRows" :key="`skeleton-${n}`" data-slot="data-table-skeleton-row">
            <TableCell v-if="$slots.expanded" :label="labels.detailsColumn" :class="cn(selectCellClasses, pins.body('__expand')?.class)" v-bind="pins.body('__expand')?.bind"><div class="size-4 rounded bg-muted motion-safe:animate-pulse" /></TableCell>
            <TableCell v-if="selectable" :label="labels.select" :class="cn(selectCellClasses, pins.body('__select')?.class)" v-bind="pins.body('__select')?.bind"><div class="h-4 w-4 rounded bg-muted motion-safe:animate-pulse" /></TableCell>
            <TableCell v-for="column in shownColumns" :key="column.key" :label="cellLabel(column)" :class="cn(column.class, cellExtra(column), pins.body(column.key)?.class)" v-bind="pins.body(column.key)?.bind">
              <div data-slot="data-table-skeleton" class="h-4 rounded bg-muted motion-safe:animate-pulse" />
            </TableCell>
          </TableRow>
        </template>
        <TableEmpty v-else-if="showEmpty" :colspan="colCount">
          <slot name="empty">{{ builtIn.emptyText }}</slot>
        </TableEmpty>
        <template v-else>
          <DataTableRow
            v-for="{ entry, position, spacers, after } in bodyRows"
            :key="entry.renderKey"
            :space-before="spacers"
            :space-after="after"
            :entry="entry as never"
            :position="position"
            :window-index="win.windowed.value ? position : undefined"
            :selectable="selectable"
            :expandable="!!$slots.expanded"
            :expanded="expandedSet.has(entry.id)"
            :selected="isSelected(entry.id)"
            :active="position === activeIndex"
            :tab-stop="navigable ? (position === tabStopIndex ? 0 : -1) : rowClickable ? 0 : undefined"
            :row-class="rowClasses"
            :slot-fns="slots"
            :api="rowApi"
            :revision="rowRevision()"
          />
        </template>
      </TableBody>
      <TableFooter v-if="$slots.footer">
        <slot name="footer" />
      </TableFooter>
    </Table>

    <nav
      v-if="showPager"
      data-slot="data-table-pager"
      :aria-label="labels.pagination"
      class="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground"
    >
      <div v-if="showMatching" data-slot="data-table-select-matching" class="flex w-full flex-wrap items-center gap-2">
        <p class="tabular-nums">{{ everyMatching ? formatCounts(labels.allSelected, { count: total }) : pluralText(labels, 'pageSelected', pageSelectedCount, props.locale ?? config.locale) }}</p>
        <Button v-if="everyMatching" variant="outline" size="sm" @click="clearSelection">{{ labels.clearSelection }}</Button>
        <Button v-else variant="outline" size="sm" @click="selectMatching">{{ formatCounts(labels.selectAllMatching, { count: total }) }}</Button>
      </div>
      <p class="tabular-nums">{{ formatCounts(labels.summary, { from: range.start + 1, to: range.end, total }) }}</p>
      <div class="flex items-center gap-2">
        <Button variant="outline" size="sm" :disabled="loading || currentPage <= 1" @click="goTo(currentPage - 1)">{{ labels.previous }}</Button>
        <span class="tabular-nums" aria-live="polite">{{ formatCounts(labels.page, { page: currentPage, pages: pageCount }) }}</span>
        <Button variant="outline" size="sm" :disabled="loading || currentPage >= pageCount" @click="goTo(currentPage + 1)">{{ labels.next }}</Button>
      </div>
    </nav>
    <p data-slot="data-table-sort-status" role="status" class="sr-only">{{ sortAnnouncement }}</p>
  </div>
</template>
