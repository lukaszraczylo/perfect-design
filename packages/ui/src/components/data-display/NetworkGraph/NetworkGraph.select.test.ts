import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import NetworkGraph from './NetworkGraph.vue'

const nodes = [{ id: 'a', label: 'Depot', group: 'North' }, { id: 'b', label: 'Yard' }, { id: 'c', label: 'Dock' }]
const edges = [{ from: 'a', to: 'b', weight: 2 }, { from: 'b', to: 'c' }, { from: 'a', to: 'gone' }]
const draw = (props: Record<string, unknown> = {}) => mount(NetworkGraph, { props: { label: 'Sample', nodes, edges, ...props } })
const node = (w: ReturnType<typeof draw>, i: number) => w.find(`[data-slot="network-graph-node"][data-index="${i}"]`)

describe('NetworkGraph: selectable', () => {
  it('stays an image without the prop', async () => {
    const w = draw()
    expect(node(w, 0).attributes('role')).toBe('img')
    await node(w, 0).trigger('click')
    await node(w, 0).trigger('keydown', { key: 'Enter' })
    expect(w.emitted('select')).toBeUndefined()
  })
  it('emits the node and its connections on click, Enter and Space', async () => {
    const w = draw({ selectable: true })
    expect(node(w, 0).attributes('role')).toBe('button')
    await node(w, 0).trigger('click')
    await node(w, 0).trigger('keydown', { key: 'Enter' })
    await node(w, 0).trigger('keydown', { key: ' ' })
    expect(w.emitted('select')).toHaveLength(3)
    expect(w.emitted('select')![0]).toEqual([{ id: 'a', node: nodes[0], edges: [edges[0]] }])
  })
})

describe('NetworkGraph: labels', () => {
  it('replaces names, the summary, table headers and notes', () => {
    const w = draw({ labels: { node: '{name}: {connections}', connections: '{count} Kanten', connectionsOne: '{count} Kante', noGroup: 'Ohne', nodeColumn: 'Knoten', skippedOne: '{count} fehlt' } })
    expect(node(w, 1).attributes('aria-label')).toBe('Yard: 2 Kanten: Depot, Dock')
    expect(w.text()).toContain('Ohne')
    expect(w.text()).toContain('Knoten')
    expect(w.find('[data-slot="network-graph-message"]').text()).toBe('1 fehlt')
  })
  it('keeps an explicit emptyText over the label', () => {
    expect(draw({ nodes: [], labels: { empty: 'Leer' } }).text()).toBe('Leer')
    expect(draw({ nodes: [], emptyText: 'Nichts', labels: { empty: 'Leer' } }).text()).toBe('Nichts')
  })
})
