import { describe, expect, it } from 'vitest'
import { buildRows } from './helpers'

describe('buildRows on many entries', () => {
  const entries = Array.from({ length: 20_000 }, (_, i) => ({ id: i, label: 'x', value: i % 10_000 }))
  it.each(['competition', 'dense', 'none'] as const)('ranks 20,000 entries quickly (%s)', (ties) => {
    const start = performance.now()
    const rows = buildRows(entries, 'desc', ties)
    expect(performance.now() - start).toBeLessThan(1000)
    expect(rows.slice(0, 3).map((r) => r.rank)).toEqual(ties === 'none' ? [1, 2, 3] : ties === 'dense' ? [1, 1, 2] : [1, 1, 3])
  })
  it('ranks an unsorted list by value', () => {
    const list = [{ id: 'a', label: 'a', value: 1 }, { id: 'b', label: 'b', value: 3 }, { id: 'c', label: 'c', value: 3 }]
    expect(buildRows(list, 'none', 'competition').map((r) => r.rank)).toEqual([3, 1, 1])
    expect(buildRows(list, 'asc', 'dense').map((r) => r.rank)).toEqual([1, 2, 2])
  })
})
