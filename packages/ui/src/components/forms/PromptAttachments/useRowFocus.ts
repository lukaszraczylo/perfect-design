import { nextTick, watch, type Ref, type WatchSource } from 'vue'

/**
 * Keeps keyboard focus in a list whose focused row is removed: the row that takes its place (or the last one) gets it.
 * Rows carry `data-key`; `control` picks what to focus inside a row.
 */
export function useRowFocus(root: Ref<HTMLElement | null>, source: WatchSource, row: string, control: string, fallback?: () => HTMLElement | null | undefined): void {
  const rows = () => [...(root.value?.querySelectorAll<HTMLElement>(row) ?? [])]
  watch(
    source,
    async () => {
      const before = rows()
      const index = before.findIndex((el) => el.contains(document.activeElement))
      if (index < 0) return
      const key = before[index]!.dataset.key
      await nextTick()
      if (document.activeElement && document.activeElement !== document.body) return
      const after = rows()
      const target = after.find((el) => el.dataset.key === key) ?? after[Math.min(index, after.length - 1)]
      const next = target ? target.querySelector<HTMLElement>(control) : fallback?.()
      next?.focus()
    },
    { flush: 'pre' },
  )
}
