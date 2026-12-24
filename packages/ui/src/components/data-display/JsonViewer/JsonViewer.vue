<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, onUpdated, reactive, ref, useTemplateRef, watch } from 'vue'
import { cn } from '../../../lib/cn'
import { faCheck, faChevronRight, faCopy } from '../../../lib/icons'
import { focusRing } from '../../../lib/styles'
import { isRtl } from '../../../lib/direction'
import { fillTemplate } from '../../../lib/plural'
import { useConfig, useConfigLabels } from '../../layout/ConfigProvider/config'
import type { BaseProps } from '../../../lib/types'
import { useClipboard } from '../../../lib/use-helpers'
import Icon from '../../primitives/Icon/Icon.vue'
import { useVirtualWindow } from '../_shared/useVirtualWindow'
import { JSON_VIEWER_MAX_AUTO_DEPTH, JSON_VIEWER_MAX_ROWS, buildRows, collectExpandablePaths, type JsonViewerRow } from './jsonTree'
import { JSON_VIEWER_SIZES, JSON_VIEWER_VARIANTS, jsonViewerValueVariants, jsonViewerVariants, type JsonViewerSize, type JsonViewerVariant } from './variants'
import { useStatusRegion } from './useStatusRegion'
import { valueText } from './valueText'

/** Methods on a `JsonViewer` template ref. */
export interface JsonViewerExposed {
  expandAll: () => void
  collapseAll: () => void
}

export interface JsonViewerCopyEvent {
  /** The copied JSON path, e.g. `$.users[0].name`. */
  path: string
  /** False when the clipboard was unavailable or rejected. */
  ok: boolean
  /** Set when the value at `path` was copied instead of the path. */
  kind?: 'value'
}

export interface JsonViewerLabels {
  /** `{path}` is filled in. */
  copyPath: string
  copyValue: string
  pathCopied: string
  valueCopied: string
  copyFailed: string
  /** `{count}` is filled in. */
  more: string
  left: string
  truncated: string
  circular: string
  unreadable: string
}

export interface JsonViewerProps extends BaseProps {
  /** Any value: objects, arrays, Map, Set, Date, BigInt, functions, circular graphs... Replace it (do not mutate) to update the view. */
  value?: unknown
  /** Levels opened initially when `v-model:expanded` is not used. 0 = fully collapsed, 1 = root only. Capped at 32. */
  defaultExpandDepth?: number
  /** Children rendered per container before a "Show N more" row. Invalid values fall back to 100. */
  maxItems?: number
  /** Strings longer than this are truncated with an ellipsis (full text in the tooltip). */
  maxStringLength?: number
  /** Label shown on the root row. */
  rootLabel?: string
  /** Show a copy-path button on every row (the `c` key always works). */
  showCopy?: boolean
  variant?: JsonViewerVariant
  size?: JsonViewerSize
  /** Accessible name of the tree. */
  label?: string
  /** Show a copy-value button on every row (the `v` key then works too). */
  copyValue?: boolean
  /** Above this many rows only the rows in view are in the DOM and the tree scrolls itself. Default 500; `Infinity` renders every row. */
  windowAfter?: number
  /** Replaces built-in text. Keys also come from `ConfigProvider` as `jsonViewer.<key>`. */
  labels?: Partial<JsonViewerLabels>
}

const DEFAULT_LABELS: JsonViewerLabels = {
  copyPath: 'Copy path {path}',
  copyValue: 'Copy value {path}',
  pathCopied: 'Path copied',
  valueCopied: 'Value copied',
  copyFailed: 'Copy failed',
  more: 'Show {count} more',
  left: '({count} left)',
  truncated: 'Output truncated after {count} rows',
  circular: '[Circular]',
  unreadable: '[unreadable]',
}

const props = withDefaults(defineProps<JsonViewerProps>(), {
  defaultExpandDepth: 1,
  maxItems: 100,
  maxStringLength: 120,
  showCopy: true,
  variant: 'default',
  size: 'md',
  label: 'JSON',
  copyValue: false,
  windowAfter: Infinity,
  labels: undefined,
})
/** Paths of open containers (`v-model:expanded`). Leave unbound for uncontrolled use driven by `defaultExpandDepth`. */
const expanded = defineModel<string[]>('expanded')
const emit = defineEmits<{
  /** A path copy finished. */
  copy: [event: JsonViewerCopyEvent]
}>()

const root = useTemplateRef<HTMLElement>('root')
const extra = reactive(new Map<string, number>())
const focusedKey = ref<string | null>(null)
const config = useConfig()
const configured = useConfigLabels('jsonViewer', DEFAULT_LABELS)
const t = computed<JsonViewerLabels>(() => ({ ...configured.value, ...props.labels }))
const copiedPath = ref<string | null>(null)
const copiedKind = ref<'path' | 'value'>('path')
const failed = ref(false)
let failTimer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(failTimer))
const { copy, copied } = useClipboard({ legacy: true })
watch(copied, (v) => {
  if (!v) copiedPath.value = null
})
const announcement = computed(() => {
  if (failed.value) return t.value.copyFailed
  if (copiedPath.value === null) return ''
  return copiedKind.value === 'value' ? t.value.valueCopied : t.value.pathCopied
})
useStatusRegion(root, 'json-viewer-status', announcement)
const depthLimit = computed(() => {
  const d = Number(props.defaultExpandDepth)
  return Number.isNaN(d) ? 1 : Math.min(Math.max(Math.floor(d), 0), JSON_VIEWER_MAX_AUTO_DEPTH)
})
const itemLimit = computed(() => {
  const n = Number(props.maxItems)
  return Number.isNaN(n) || n < 1 ? 100 : Math.floor(n)
})
const stringLimit = computed(() => {
  const n = Number(props.maxStringLength)
  return Number.isNaN(n) || n < 1 ? 120 : Math.floor(n)
})
const expandedSet = computed(() => (Array.isArray(expanded.value) ? new Set(expanded.value) : null))

const rows = computed<JsonViewerRow[]>(() =>
  buildRows(props.value, {
    expanded: expandedSet.value,
    defaultDepth: depthLimit.value,
    maxItems: itemLimit.value,
    maxStringLength: stringLimit.value,
    extra,
    rootLabel: props.rootLabel,
  }),
)
const tabbableIndex = computed(() => Math.max(0, focusedKey.value === null ? 0 : rows.value.findIndex((r) => r.key === focusedKey.value)))
const tabbableKey = computed(() => rows.value[tabbableIndex.value]!.key)

/* ---- windowing: a very large tree keeps the rows in view, and the focused row, in the DOM */
const ROW_PX = 24
const windowed = computed(() => rows.value.length > (typeof props.windowAfter === 'number' && props.windowAfter >= 0 ? props.windowAfter : Infinity))
const viewportH = ref(0)
const win = useVirtualWindow({ count: () => rows.value.length, rowHeight: () => undefined, estimate: () => ROW_PX, viewport: () => viewportH.value || 600, overscan: 20 })
watch(rows, () => win.reset())
const visible = computed(() => {
  if (!windowed.value) return rows.value.map((row) => ({ row, index: undefined, space: undefined }))
  const { start, end } = win.range.value
  const indexes = Array.from({ length: end - start }, (_, i) => start + i)
  const tab = tabbableIndex.value
  if (tab < start) indexes.unshift(tab)
  else if (tab >= end) indexes.push(tab)
  return indexes.map((index, i) => {
    const gap = win.offsetOf(index) - win.offsetOf(i ? indexes[i - 1]! + 1 : 0)
    const tail = i === indexes.length - 1 ? win.total.value - win.offsetOf(index + 1) : 0
    return { row: rows.value[index]!, index, space: { marginTop: gap ? `${gap}px` : undefined, marginBottom: tail ? `${tail}px` : undefined } }
  })
})
const measure = () => {
  if (windowed.value) win.measure(root.value)
}
let observer: ResizeObserver | undefined
onMounted(() => {
  viewportH.value = root.value?.clientHeight ?? 0
  if (typeof ResizeObserver !== 'undefined' && root.value) {
    observer = new ResizeObserver(() => (viewportH.value = root.value?.clientHeight ?? 0))
    observer.observe(root.value)
  }
  measure()
})
onUpdated(measure)
onBeforeUnmount(() => observer?.disconnect())
function onScroll() {
  if (windowed.value && root.value) win.scrollTop.value = root.value.scrollTop
}

function currentPaths(): string[] {
  return expanded.value ?? collectExpandablePaths(props.value, depthLimit.value)
}
function setOpen(path: string, open: boolean) {
  const cur = currentPaths()
  expanded.value = open ? [...cur.filter((p) => p !== path), path] : cur.filter((p) => p !== path)
}
function toggle(row: JsonViewerRow) {
  if (row.kind === 'node' && row.expandable) setOpen(row.path, !row.expanded)
}
function showMore(row: JsonViewerRow) {
  extra.set(row.path, (extra.get(row.path) ?? 0) + row.chunk)
}
/** Toggle a node or reveal more children; the first newly revealed row takes the old "more" row's position and gets focus. */
function activate(row: JsonViewerRow, index: number) {
  if (row.kind !== 'more') return toggle(row)
  showMore(row)
  void nextTick(() => focusIndex(index))
}

function expandAll() {
  expanded.value = collectExpandablePaths(props.value, Infinity)
}
function collapseAll() {
  expanded.value = []
}
const exposed: JsonViewerExposed = { expandAll, collapseAll }
defineExpose(exposed)

async function copyFrom(path: string, kind: 'path' | 'value', text: () => string) {
  clearTimeout(failTimer)
  failed.value = false
  let ok = false
  try {
    ok = await copy(text())
  } catch {
    ok = false
  }
  copiedPath.value = ok ? path : null
  copiedKind.value = kind
  if (!ok) {
    failed.value = true
    failTimer = setTimeout(() => (failed.value = false), 2000)
  }
  emit('copy', kind === 'value' ? { path, ok, kind } : { path, ok })
}
const copyPath = (path: string) => copyFrom(path, 'path', () => path)
const copyRowValue = (row: JsonViewerRow) => copyFrom(row.path, 'value', () => valueText(row.value))

function focusIndex(i: number) {
  const key = rows.value[Math.min(Math.max(i, 0), rows.value.length - 1)]!.key
  focusedKey.value = key
  void nextTick(() => Array.from(root.value?.querySelectorAll<HTMLElement>('[data-slot="json-viewer-row"]') ?? []).find((el) => el.dataset.rowKey === key)?.focus())
}
const rowText = (row: JsonViewerRow) => (row.type === 'circular' ? t.value.circular : row.type === 'unreadable' ? t.value.unreadable : row.text)
const noteText = () => fillTemplate(t.value.truncated, { count: JSON_VIEWER_MAX_ROWS.toLocaleString(config.value.locale ?? 'en-US') })

function rowFromEvent(e: Event): { row: JsonViewerRow; index: number } | null {
  const key = (e.target as HTMLElement | null)?.closest?.('[data-slot="json-viewer-row"]')?.getAttribute('data-row-key')
  const index = rows.value.findIndex((r) => r.key === key)
  return index < 0 ? null : { row: rows.value[index], index }
}

function onKeydown(e: KeyboardEvent) {
  if ((e.target as HTMLElement | null)?.closest?.('button')) return // native button behaviour
  const hit = rowFromEvent(e)
  if (!hit || e.altKey || e.ctrlKey || e.metaKey) return
  const { row, index } = hit
  const rtl = isRtl(e.target as Element)
  const key = rtl && e.key === 'ArrowLeft' ? 'ArrowRight' : rtl && e.key === 'ArrowRight' ? 'ArrowLeft' : e.key
  switch (key) {
    case 'ArrowDown':
      focusIndex(index + 1)
      break
    case 'ArrowUp':
      focusIndex(index - 1)
      break
    case 'Home':
      focusIndex(0)
      break
    case 'End':
      focusIndex(rows.value.length - 1)
      break
    case 'ArrowRight':
      if (row.kind !== 'node' || !row.expandable) return
      if (!row.expanded) setOpen(row.path, true)
      else focusIndex(index + 1)
      break
    case 'ArrowLeft':
      if (row.kind === 'node' && row.expanded) setOpen(row.path, false)
      else if (row.parentKey !== undefined) focusIndex(rows.value.findIndex((r) => r.key === row.parentKey))
      break
    case 'Enter':
    case ' ':
      activate(row, index)
      break
    case 'c':
      if (row.kind !== 'node') return
      void copyPath(row.path)
      break
    case 'v':
      if (row.kind !== 'node' || !props.copyValue) return
      void copyRowValue(row)
      break
    default:
      return
  }
  e.preventDefault()
}

function onClick(e: MouseEvent) {
  const hit = rowFromEvent(e)
  if (hit) {
    focusedKey.value = hit.row.key
    activate(hit.row, hit.index)
  }
}
function onFocusin(e: FocusEvent) {
  const hit = rowFromEvent(e)
  if (hit) focusedKey.value = hit.row.key
}

const COPY_BUTTON =
  'inline-flex size-6 shrink-0 items-center justify-center self-center rounded-sm text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-accent-foreground group-hover/row:opacity-100 group-focus-within/row:opacity-100 motion-reduce:transition-none'

const variant = computed<JsonViewerVariant>(() => (JSON_VIEWER_VARIANTS.includes(props.variant) ? props.variant : 'default'))
const size = computed<JsonViewerSize>(() => (JSON_VIEWER_SIZES.includes(props.size) ? props.size : 'md'))
const classes = computed(() => cn(jsonViewerVariants({ variant: variant.value, size: size.value }), windowed.value && 'max-h-screen overflow-auto', props.class))
</script>

<template>
  <div ref="root" data-slot="json-viewer" role="tree" :aria-label="label" :class="classes" @keydown="onKeydown" @click="onClick" @focusin="onFocusin" @scroll.passive="onScroll">
    <div
      v-for="{ row, index, space } in visible"
      :key="row.key"
      :data-index="index"
      data-slot="json-viewer-row"
      role="treeitem"
      :data-row-key="row.key"
      :data-kind="row.kind"
      :aria-level="row.depth + 1"
      :aria-posinset="row.posinset"
      :aria-setsize="row.setsize"
      :aria-expanded="row.expandable ? (row.expanded ? 'true' : 'false') : undefined"
      :aria-disabled="row.kind === 'note' ? 'true' : undefined"
      :tabindex="tabbableKey === row.key ? 0 : -1"
      :style="[{ paddingInlineStart: `${row.depth * 1 + 0.25}rem` }, space]"
      :class="
        cn(
          'group/row flex items-baseline gap-1 rounded-sm py-0.5 pe-1 hover:bg-accent/50',
          focusRing,
          (row.expandable || row.kind === 'more') && 'cursor-pointer',
        )
      "
    >
      <template v-if="row.kind === 'node'">
        <span data-slot="json-viewer-toggle" aria-hidden="true" class="flex size-4 shrink-0 items-center justify-center self-center text-muted-foreground">
          <Icon v-if="row.expandable" :icon="faChevronRight" size="xs" :class="cn('transition-transform motion-reduce:transition-none', row.expanded ? 'rotate-90' : 'rtl:rotate-180')" />
        </span>
        <template v-if="row.label !== undefined">
          <span data-slot="json-viewer-key" :class="row.indexLabel ? 'text-muted-foreground' : 'text-foreground'">{{ row.label }}</span>
          <span aria-hidden="true" class="text-muted-foreground">:</span>
        </template>
        <span data-slot="json-viewer-value" :data-type="row.type" :data-truncated="row.truncated ? 'true' : undefined" :title="row.title" :class="jsonViewerValueVariants({ type: row.type })">{{
          rowText(row)
        }}</span>
        <span v-if="row.circularPath" data-slot="json-viewer-circular-target" class="text-xs text-muted-foreground">&rarr; {{ row.circularPath }}</span>
        <button
          v-if="showCopy"
          type="button"
          data-slot="json-viewer-copy"
          tabindex="-1"
          :aria-label="fillTemplate(t.copyPath, { path: row.path })"
          :class="cn(COPY_BUTTON, 'ms-auto', focusRing, copiedPath === row.path && copiedKind === 'path' && 'text-success opacity-100')"
          @click.stop="copyPath(row.path)"
        >
          <Icon :icon="copiedPath === row.path && copiedKind === 'path' ? faCheck : faCopy" size="xs" />
        </button>
        <button
          v-if="copyValue"
          type="button"
          data-slot="json-viewer-copy-value"
          tabindex="-1"
          :aria-label="fillTemplate(t.copyValue, { path: row.path })"
          :class="cn(COPY_BUTTON, !showCopy && 'ms-auto', focusRing, copiedPath === row.path && copiedKind === 'value' && 'text-success opacity-100')"
          @click.stop="copyRowValue(row)"
        >
          <Icon v-if="copiedPath === row.path && copiedKind === 'value'" :icon="faCheck" size="xs" />
          <span v-else aria-hidden="true" class="text-xs leading-none">{}</span>
        </button>
      </template>
      <template v-else-if="row.kind === 'more'">
        <span class="size-4 shrink-0" aria-hidden="true" />
        <span data-slot="json-viewer-more" class="text-primary underline-offset-2 hover:underline">{{ fillTemplate(t.more, { count: String(row.chunk) }) }}</span>
        <span class="text-xs text-muted-foreground">{{ fillTemplate(t.left, { count: String(row.remaining) }) }}</span>
      </template>
      <template v-else>
        <span class="size-4 shrink-0" aria-hidden="true" />
        <span data-slot="json-viewer-note" class="italic text-muted-foreground">{{ noteText() }}</span>
      </template>
    </div>
  </div>
</template>
