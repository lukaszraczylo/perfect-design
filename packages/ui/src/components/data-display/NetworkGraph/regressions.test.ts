import { describe, expect, it } from 'vitest'
import { normalizeGraph } from './graphData'
import { edgeWidths } from './networkGeometry'

describe('edgeWidths', () => {
  it('handles more weighted edges than a spread argument list holds', () => {
    const edges = Array.from({ length: 200_000 }, (_, i) => ({ from: 'a', to: 'b', weight: i + 1 }))
    const widths = edgeWidths(normalizeGraph([{ id: 'a' }, { id: 'b' }], edges, 10))
    expect([widths[0], widths.at(-1)]).toEqual([1, 4])
  })
})
