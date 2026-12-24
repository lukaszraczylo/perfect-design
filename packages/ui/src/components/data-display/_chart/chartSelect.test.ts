import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import Sankey from '../Sankey/Sankey.vue'
import Treemap from '../Treemap/Treemap.vue'

enableAutoUnmount(afterEach)

const links = [{ source: 'a', target: 'b', value: 4 }, { source: 'a', target: 'c', value: 2 }]
const data = [{ label: 'g', children: [{ label: 'x', value: 3 }, { label: 'y', value: 1 }] }]

describe('Sankey select', () => {
  it('stays a plain image without a listener', () => {
    const w = mount(Sankey, { props: { links, label: 'x' } })
    expect(w.find('svg').attributes('role')).toBe('img')
    expect(w.find('[role="button"]').exists()).toBe(false)
    expect(w.find('[tabindex]').exists()).toBe(false)
  })

  it('emits the node or link on click, Enter and Space, with one tab stop', async () => {
    const seen: unknown[] = []
    const w = mount(Sankey, { props: { links, label: 'x', onSelect: (e: unknown) => seen.push(e) }, attachTo: document.body })
    expect(w.find('svg').attributes('role')).toBe('group')
    const items = w.findAll('[role="button"]')
    expect(items).toHaveLength(5)
    expect(items.filter((i) => i.attributes('tabindex') === '0')).toHaveLength(1)
    await w.find('[data-slot="sankey-node"]').trigger('click')
    await w.find('[data-slot="sankey-link"]').trigger('keydown', { key: 'Enter' })
    await w.find('[data-slot="sankey-link"]').trigger('keydown', { key: ' ' })
    expect(seen).toEqual([
      { type: 'node', id: 'a', label: 'a', value: 6 },
      { type: 'link', source: 'a', target: 'b', value: 4 },
      { type: 'link', source: 'a', target: 'b', value: 4 },
    ])
  })

  it('moves focus with the arrow keys', async () => {
    const w = mount(Sankey, { props: { links, label: 'x', onSelect: () => {} }, attachTo: document.body })
    const items = w.findAll('[role="button"]')
    ;(items[0]!.element as HTMLElement).focus()
    await items[0]!.trigger('keydown', { key: 'ArrowRight' })
    expect(document.activeElement).toBe(items[1]!.element)
  })
})

describe('Treemap select', () => {
  it('keeps cells as images without a listener', () => {
    const w = mount(Treemap, { props: { data, label: 'x' } })
    expect(w.find('[data-slot="treemap-cell"]').attributes('role')).toBe('img')
  })

  it('emits the leaf on click, Enter and Space', async () => {
    const seen: unknown[] = []
    const w = mount(Treemap, { props: { data, label: 'x', onSelect: (e: unknown) => seen.push(e) } })
    const cell = w.find('[data-slot="treemap-cell"]')
    expect(cell.attributes('role')).toBe('button')
    await cell.trigger('click')
    await cell.trigger('keydown', { key: 'Enter' })
    await cell.trigger('keydown', { key: ' ' })
    expect(seen).toHaveLength(3)
    expect(seen[0]).toEqual({ label: 'x', path: ['g', 'x'], value: 3 })
  })
})
