/** What the chart tooltip shows for one point. */
export interface ChartTipContent {
  title: string
  rows?: { name: string; value: string; swatch?: string }[]
  /** ViewBox position across the point axis (y for a vertical chart). */
  at?: number
}

/** Index of the entry of ascending `list` closest to `value`, or -1 for an empty list. */
export function nearestIndex(list: readonly number[], value: number): number {
  let best = -1
  for (let i = 0; i < list.length; i++) if (best < 0 || Math.abs(list[i]! - value) < Math.abs(list[best]! - value)) best = i
  return best
}
