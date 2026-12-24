import { describe, expect, it } from 'vitest'
import { layoutGraph } from './layout'
import { measureText, wrapText } from './text'

const nodes = ['a', 'b'].map((id) => ({ id, width: 80, height: 40 }))
const options = { direction: 'TB' as const, nodeSep: 28, rankSep: 45, clusterPad: 12 }

describe('layoutGraph with very long links', () => {
  it('caps the stretch of one edge', () => {
    const at = (minLen: number) => layoutGraph(nodes, [{ id: 'e', from: 'a', to: 'b', minLen }], [], options).height
    expect(at(1_000_000)).toBe(at(20))
    expect(at(20)).toBeGreaterThan(at(5))
  })
  it('draws 33 edges of 1900 ranks', () => {
    const edges = Array.from({ length: 33 }, (_, i) => ({ id: `e${i}`, from: 'a', to: 'b', minLen: 1900 }))
    expect(Number.isFinite(layoutGraph(nodes, edges, [], options).height)).toBe(true)
  })
})

describe('wrapText with a very long word', () => {
  it('cuts it into lines that fit, in linear time', () => {
    const word = 'a'.repeat(200_000)
    const started = performance.now()
    const lines = wrapText(word, 200, 14)
    expect(performance.now() - started).toBeLessThan(2000)
    expect(lines.join('')).toBe(word)
    expect(lines.every((l) => measureText(l, 14) <= 200)).toBe(true)
  })
})
