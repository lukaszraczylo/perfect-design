import { afterEach, describe, expect, it } from 'vitest'
import { EDGES, NODES, edgesProp, key, mountCanvas, nodeEl, nodesProp, unmountAll } from './testing'
import type { FlowNode } from './types'

afterEach(unmountAll)

type Api = { undo: () => void; redo: () => void; deleteSelected: () => void; selectAll: () => void; autoLayout: () => void; clearHistory: () => void }
const api = (w: ReturnType<typeof mountCanvas>) => w.vm as unknown as Api
const move = async (w: ReturnType<typeof mountCanvas>, id = 'a') => {
  key(nodeEl(w, id), 'ArrowRight', { altKey: true })
  await w.vm.$nextTick()
}
const at = (w: ReturnType<typeof mountCanvas>) => Object.fromEntries(nodesProp(w).map((n) => [n.id, n.x]))
const server: FlowNode = { id: 'server', label: 'Server', x: 600, y: 0 }

describe('FlowCanvas: undo keeps outside changes', () => {
  it('keeps a node, an edge and a new label added by the app', async () => {
    const w = mountCanvas()
    await move(w)
    await w.setProps({ nodes: [...nodesProp(w).map((n) => (n.id === 'a' ? { ...n, label: 'Renamed' } : n)), server], edges: [...edgesProp(w), { id: 'e2', from: 'b', to: 'server' }] } as never)
    api(w).undo()
    await w.vm.$nextTick()
    expect(at(w)).toEqual({ a: 0, b: 300, c: 0, server: 600 })
    expect(nodesProp(w)[0]!.label).toBe('Renamed')
    expect(edgesProp(w).map((e) => e.id)).toEqual(['e1', 'e2'])
    api(w).redo()
    await w.vm.$nextTick()
    expect(at(w)).toEqual({ a: 10, b: 300, c: 0, server: 600 })
    expect(edgesProp(w).map((e) => e.id)).toEqual(['e1', 'e2'])
  })
  it('brings deleted items back in place next to new ones', async () => {
    const w = mountCanvas()
    await w.vm.$nextTick()
    key(nodeEl(w, 'a'), 'Enter')
    api(w).deleteSelected()
    await w.vm.$nextTick()
    await w.setProps({ nodes: [...nodesProp(w), server] } as never)
    api(w).undo()
    await w.vm.$nextTick()
    expect(nodesProp(w).map((n) => n.id)).toEqual(['a', 'b', 'c', 'server'])
    expect(edgesProp(w)).toEqual(EDGES())
    api(w).redo()
    await w.vm.$nextTick()
    expect(nodesProp(w).map((n) => n.id)).toEqual(['b', 'c', 'server'])
  })
  it('does not restore a connection whose node the app removed', async () => {
    const w = mountCanvas()
    api(w).selectAll()
    api(w).deleteSelected()
    await w.vm.$nextTick()
    await w.setProps({ nodes: [] } as never)
    api(w).undo()
    await w.vm.$nextTick()
    expect(nodesProp(w)).toEqual(NODES())
    expect(edgesProp(w)).toEqual(EDGES())
  })
  it('does not merge key moves across an outside change', async () => {
    const w = mountCanvas()
    await move(w)
    await w.setProps({ nodes: [...nodesProp(w), server] } as never)
    await move(w)
    api(w).undo()
    api(w).undo()
    await w.vm.$nextTick()
    expect(at(w)).toEqual({ a: 0, b: 300, c: 0, server: 600 })
  })
  it('clearHistory() forgets undo and redo steps', async () => {
    const w = mountCanvas()
    await move(w)
    api(w).clearHistory()
    await w.vm.$nextTick()
    api(w).undo()
    await w.vm.$nextTick()
    expect(at(w).a).toBe(10)
    const button = w.findAll('button').find((b) => b.text() === 'Undo')!
    expect(button.attributes('disabled')).toBeDefined()
  })
})
