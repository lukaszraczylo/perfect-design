import { computed, onBeforeUnmount, onMounted, shallowRef, watch, type Ref } from 'vue'
import { stickyOffsets } from '../DataGrid/column-sizing'
import type { DataGridPinned } from '../DataGrid/types'
import type { TableVariant } from '../Table/variants'
import { pinnedCellClasses, pinnedHeadClasses } from './pinnedClasses'

/** Pinned columns are released when they would cover more than this share of the scroll container. */
export const MAX_PINNED_SHARE = 0.5
/** Room for the focus ring next to a pinned edge, in px. */
const RING = 4

export interface PinnedAttrs {
  class: string
  /** Spread on the cell. Absent keys, not `undefined` ones: the server writes `style=""` for those. */
  bind: { style: { insetInlineStart?: string; insetInlineEnd?: string }; 'data-pinned': DataGridPinned }
}

export interface PinnedColumnsOptions {
  root: Ref<HTMLElement | null>
  /** One entry per header cell, in DOM order. */
  columns: () => { key: string; side: DataGridPinned | undefined }[]
  variant: () => TableVariant
  striped: () => boolean
}

/** Sticky offsets for pinned columns, measured from the header cells. Inactive until there is layout to measure. */
export function usePinnedColumns(options: PinnedColumnsOptions) {
  const columns = computed(options.columns)
  const wanted = computed(() => columns.value.some((c) => c.side))
  const measured = shallowRef<{ widths: number[]; available: number }>({ widths: [], available: 0 })
  // Fractional widths from the observer; `offsetWidth` rounds, which can leave a hairline gap between pinned cells.
  const exact = new WeakMap<Element, number>()
  let observer: ResizeObserver | undefined
  let mounted = false

  const container = () => options.root.value?.querySelector<HTMLElement>(':scope > [data-slot=table-container]') ?? null
  const headCells = () => Array.from(container()?.querySelectorAll<HTMLElement>(':scope > table > thead > tr > th') ?? [])

  function measure() {
    const widths = headCells().map((th) => exact.get(th) ?? th.offsetWidth)
    const available = container()?.clientWidth ?? 0
    const last = measured.value
    if (last.available === available && last.widths.length === widths.length && widths.every((w, i) => w === last.widths[i])) return
    measured.value = { widths, available }
  }

  function observe() {
    observer?.disconnect()
    const box = container()
    if (!wanted.value || !box) return measure()
    if (typeof ResizeObserver !== 'undefined') {
      observer ??= new ResizeObserver((entries) => {
        for (const entry of entries) {
          const width = entry.borderBoxSize?.[0]?.inlineSize
          if (width !== undefined) exact.set(entry.target, width)
        }
        measure()
      })
      observer.observe(box)
      const table = box.querySelector(':scope > table')
      if (table) observer.observe(table)
      headCells().forEach((th, i) => {
        if (columns.value[i]?.side) observer!.observe(th, { box: 'border-box' })
      })
    }
    measure()
  }

  const layout = computed(() => {
    const list = columns.value
    const { widths, available } = measured.value
    if (!wanted.value || widths.length !== list.length || available <= 0) return null
    if (list.some((c, i) => c.side && !(widths[i]! > 0))) return null
    const offsets = stickyOffsets(widths, list.map((c) => c.side))
    return offsets.startWidth + offsets.endWidth > available * MAX_PINNED_SHARE ? null : offsets
  })

  const attrs = computed(() => {
    const head = new Map<string, PinnedAttrs>()
    const body = new Map<string, PinnedAttrs>()
    const offsets = layout.value
    if (!offsets) return { head, body }
    const list = columns.value
    const lastStart = list.map((c) => c.side).lastIndexOf('start')
    const firstEnd = list.findIndex((c) => c.side === 'end')
    list.forEach(({ key, side }, i) => {
      if (!side) return
      const style = side === 'start' ? { insetInlineStart: `${offsets.start[i]}px` } : { insetInlineEnd: `${offsets.end[i]}px` }
      const edge = i === lastStart ? 'start' : i === firstEnd ? 'end' : undefined
      const bind = { style, 'data-pinned': side }
      head.set(key, { bind, class: pinnedHeadClasses(edge, options.variant()) })
      body.set(key, { bind, class: pinnedCellClasses(edge, options.striped()) })
    })
    return { head, body }
  })

  // Keeps a focused cell clear of the pinned columns when the browser scrolls it into view.
  function pad() {
    const box = container()
    if (!box) return
    const offsets = layout.value
    box.style.scrollPaddingInlineStart = offsets?.startWidth ? `${offsets.startWidth}px` : ''
    box.style.scrollPaddingInlineEnd = offsets?.endWidth ? `${offsets.endWidth}px` : ''
    if (box.getAttribute('style') === '') box.removeAttribute('style')
  }

  // Browsers leave a partly covered element where it is on focus, whatever the scroll padding says.
  function reveal(event: FocusEvent) {
    const offsets = layout.value
    const box = container()
    const target = event.target as HTMLElement
    if (!offsets || !box || target === box || !box.contains(target) || target.closest('[data-pinned]') || !target.matches(':focus-visible')) return
    const rtl = getComputedStyle(box).direction === 'rtl'
    const rect = target.getBoundingClientRect()
    const frame = box.getBoundingClientRect()
    const min = frame.left + (rtl ? offsets.endWidth : offsets.startWidth) + RING
    const max = frame.right - (rtl ? offsets.startWidth : offsets.endWidth) - RING
    // A whole row cannot be cleared, and trying would throw the reader back to the first column.
    if (rect.width > max - min) return
    if (rect.left < min) box.scrollLeft += rect.left - min
    else if (rect.right > max) box.scrollLeft += Math.min(rect.right - max, rect.left - min)
  }

  onMounted(() => {
    mounted = true
    if (wanted.value) observe()
  })
  watch(
    () => columns.value.map((c) => `${c.key}:${c.side ?? ''}`).join('|'),
    () => {
      if (mounted && (wanted.value || measured.value.widths.length)) observe()
    },
    { flush: 'post' },
  )
  watch(layout, pad, { flush: 'post' })
  onBeforeUnmount(() => {
    mounted = false
    observer?.disconnect()
  })

  return {
    reveal,
    head: (key: string) => attrs.value.head.get(key),
    body: (key: string) => attrs.value.body.get(key),
  }
}
