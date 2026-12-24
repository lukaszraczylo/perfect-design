import type { VirtualWindow } from './useVirtualWindow'

export interface WindowedRow {
  index: number
  /** Height in px of the rows left out before this one. */
  before: number
  /** Height in px of the rows left out after this one; only set on the last one. */
  after: number
}

/** The rows of the window plus `keep` (the focused row), with the room the left out rows take. */
export function windowRows(win: VirtualWindow, keep = -1): WindowedRow[] {
  const { start, end } = win.range.value
  const indexes = Array.from({ length: end - start }, (_, i) => start + i)
  const count = win.indexAt(Infinity) + 1
  if (keep >= 0 && keep < count) {
    if (keep < start) indexes.unshift(keep)
    else if (keep >= end) indexes.push(keep)
  }
  return indexes.map((index, i) => ({
    index,
    before: win.offsetOf(index) - win.offsetOf(i ? indexes[i - 1]! + 1 : 0),
    after: i === indexes.length - 1 ? win.total.value - win.offsetOf(index + 1) : 0,
  }))
}
