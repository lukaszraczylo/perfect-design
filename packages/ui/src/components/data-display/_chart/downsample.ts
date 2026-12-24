/**
 * Indices of at most `max` points that keep the shape of `values`: both ends, the lowest and highest value of each
 * bucket, and one gap per bucket that has one. Every index when `max` is not a number of 2 or more.
 */
export function sampleIndices(values: readonly (number | null)[], max: number | undefined): number[] {
  const n = values.length
  const all = () => Array.from({ length: n }, (_, i) => i)
  if (typeof max !== 'number' || !(max >= 2) || n <= max) return all()
  const cap = Math.floor(max)
  const perBucket = values.includes(null) ? 3 : 2
  const buckets = Math.floor((cap - 2) / perBucket)
  if (buckets < 1) return Array.from({ length: cap }, (_, i) => Math.round((i * (n - 1)) / (cap - 1)))
  const inner = n - 2
  const out = [0]
  for (let b = 0; b < buckets; b++) {
    const start = 1 + Math.floor((b * inner) / buckets)
    const end = 1 + Math.floor(((b + 1) * inner) / buckets)
    let low = -1
    let high = -1
    let gap = -1
    for (let i = start; i < end; i++) {
      const v = values[i]
      if (v === null || v === undefined) {
        if (gap < 0) gap = i
        continue
      }
      if (low < 0 || v < values[low]!) low = i
      if (high < 0 || v > values[high]!) high = i
    }
    out.push(...[...new Set([low, high, gap])].filter((i) => i >= 0).sort((a, c) => a - c))
  }
  out.push(n - 1)
  return out
}
