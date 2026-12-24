import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import FlowCanvas from './FlowCanvas.vue'
import { EDGES, NODES, key, mountCanvas, nodeEl, status, unmountAll } from './testing'

afterEach(unmountAll)

describe('FlowCanvas: labels', () => {
  it('replaces toolbar, help, list and announcement text', async () => {
    const w = mountCanvas({ labels: { fit: 'Einpassen', help: 'Hilfe', showList: 'Liste', movedTo: '{name} nach {x}, {y}', nodesHeading: 'Knoten: {count}' } })
    expect(w.text()).toContain('Einpassen')
    expect(w.text()).toContain('Liste')
    expect(w.text()).toContain('Knoten: 3')
    expect(w.find('[data-slot="flow-canvas-help"]').text()).toBe('Hilfe')
    key(nodeEl(w, 'a'), 'ArrowRight', { altKey: true })
    await nextTick()
    expect(status(w)).toBe('Alpha nach 10, 0')
  })
  it('reads a surrounding ConfigProvider, with its plural forms', () => {
    const w = mount(ConfigProvider, {
      props: { locale: 'pl', labels: { 'flowCanvas.skipped': '{count} inne', 'flowCanvas.skippedFew': '{count} kilka', 'flowCanvas.empty': 'Pusto' } },
      slots: { default: () => [h(FlowCanvas, { label: 'a', nodes: NODES(), edges: [...EDGES(), ...['x', 'y'].map((to) => ({ id: to, from: 'a', to }))] }), h(FlowCanvas, { label: 'b' })] },
    })
    expect(w.text()).toContain('2 kilka')
    expect(w.text()).toContain('Pusto')
  })
})
