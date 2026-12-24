import { computed, nextTick, ref, watch } from 'vue'

const OVERSCAN = 5
/** Height of the list before it can be measured: the `max-h-72` of the tree. */
const VIEWPORT = 288
const DEFAULT_ROW = 32

export type WindowPart<T> = { key: string; gap: number } | { key: string; row: T }

/**
 * Renders only the rows near the scroll position, with empty space for the rest. The row that holds the tab stop is
 * always rendered, so that focus survives scrolling.
 */
export function useTreeWindow<T>(config: {
  enabled: () => boolean
  rows: () => T[]
  id: (row: T) => string
  keep: () => string | null
  rowHeight: () => number | undefined
  list: () => HTMLElement | undefined
}) {
  const top = ref(0)
  const viewport = ref(VIEWPORT)
  const measured = ref(0)
  const asked = computed(() => {
    const h = config.rowHeight()
    return typeof h === 'number' && Number.isFinite(h) && h > 0 ? h : DEFAULT_ROW
  })
  /** A style sheet can make rows taller (touch targets), so the rendered height wins. */
  const height = computed(() => measured.value || asked.value)

  function read() {
    const list = config.list()
    if (!list) return
    top.value = list.scrollTop
    viewport.value = list.clientHeight || VIEWPORT
    measured.value = list.querySelector<HTMLElement>('[data-id]')?.offsetHeight || 0
  }

  const parts = computed<WindowPart<T>[]>(() => {
    const rows = config.rows()
    if (!config.enabled()) return rows.map((row) => ({ key: config.id(row), row }))
    const h = height.value
    const last = Math.max(0, rows.length - Math.ceil(viewport.value / h))
    const first = Math.min(Math.floor(top.value / h), last)
    const start = Math.max(0, first - OVERSCAN)
    const end = Math.min(rows.length, first + Math.ceil(viewport.value / h) + OVERSCAN)
    const keep = config.keep()
    const kept = rows.findIndex((row) => config.id(row) === keep)
    const shown = Array.from({ length: end - start }, (_, i) => start + i)
    if (kept >= 0 && kept < start) shown.unshift(kept)
    if (kept >= end) shown.push(kept)
    const out: WindowPart<T>[] = []
    let next = 0
    for (const i of shown) {
      if (i > next) out.push({ key: `gap:${next}`, gap: (i - next) * h })
      out.push({ key: config.id(rows[i]!), row: rows[i]! })
      next = i + 1
    }
    if (next < rows.length) out.push({ key: `gap:${next}`, gap: (rows.length - next) * h })
    return out
  })

  /** Brings a row into view; needed where no focus call would do it (the search box has focus). */
  function show(id: string | null) {
    if (!config.enabled() || id === null) return
    void nextTick(() => {
      read()
      const list = config.list()
      const index = config.rows().findIndex((row) => config.id(row) === id)
      if (!list || index < 0) return
      const y = index * height.value
      if (y >= list.scrollTop && y + height.value <= list.scrollTop + viewport.value) return
      list.scrollTop = y
      top.value = y
    })
  }

  watch(
    () => config.list(),
    (list) => {
      if (list) return
      top.value = 0
      measured.value = 0
    },
  )

  return { parts, height: asked, read, show }
}
