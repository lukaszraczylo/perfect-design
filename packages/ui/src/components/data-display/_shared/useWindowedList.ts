/** Opt-in windowing of a list that scrolls in its own box: the rows in view and one kept row stay in the DOM. */
import { computed, onBeforeUnmount, onMounted, onUpdated, ref, watch, type ComputedRef } from 'vue'
import { useVirtualWindow } from './useVirtualWindow'

export interface WindowedRow {
  index: number
  /** Height in px of the rows left out before this one. */
  before: number
  /** Height in px of the rows left out after this one; only set on the last one. */
  after: number
}

export interface WindowedListOptions {
  count: () => number
  /** Above this many rows the list is windowed. Anything but a number from 0 up renders every row. */
  windowAfter: () => number | undefined
  estimate: () => number
  /** Row that stays rendered when it scrolls out of view (the focused one), or -1. */
  keep: () => number
  /** The scrolling element; its `[data-index]` descendants are measured. */
  scroller: () => HTMLElement | null | undefined
  /** New data: measured heights are dropped when this changes. */
  data: () => unknown
}

export function useWindowedList(options: WindowedListOptions): { windowed: ComputedRef<boolean>; rows: ComputedRef<WindowedRow[] | null>; onScroll: () => void } {
  const windowed = computed(() => {
    const after = options.windowAfter()
    return options.count() > (typeof after === 'number' && after >= 0 ? after : Infinity)
  })
  const viewport = ref(0)
  const win = useVirtualWindow({ count: options.count, rowHeight: () => undefined, estimate: options.estimate, viewport: () => viewport.value || 600, overscan: 20 })
  watch(options.data, () => win.reset())

  const rows = computed<WindowedRow[] | null>(() => {
    if (!windowed.value) return null
    const { start, end } = win.range.value
    const indexes = Array.from({ length: end - start }, (_, i) => start + i)
    const keep = options.keep()
    if (keep >= 0 && keep < options.count()) {
      if (keep < start) indexes.unshift(keep)
      else if (keep >= end) indexes.push(keep)
    }
    return indexes.map((index, i) => ({
      index,
      before: win.offsetOf(index) - win.offsetOf(i ? indexes[i - 1]! + 1 : 0),
      after: i === indexes.length - 1 ? win.total.value - win.offsetOf(index + 1) : 0,
    }))
  })

  const measure = () => {
    if (windowed.value) win.measure(options.scroller())
  }
  // Nothing is observed until the list is windowed.
  let observer: ResizeObserver | undefined
  function watchSize() {
    observer?.disconnect()
    const el = windowed.value ? options.scroller() : undefined
    if (!el) return
    const read = () => (viewport.value = el.clientHeight)
    read()
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(read)
      observer.observe(el)
    }
  }
  onMounted(() => {
    watchSize()
    measure()
  })
  watch(windowed, watchSize, { flush: 'post' })
  onUpdated(measure)
  onBeforeUnmount(() => observer?.disconnect())

  function onScroll() {
    const el = options.scroller()
    if (windowed.value && el) win.scrollTop.value = el.scrollTop
  }
  return { windowed, rows, onScroll }
}
