import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { configureStrictMode } from '../../../lib/contract'
import Field from '../Field/Field.vue'
import { useStrictHarness } from '../testing'
import TreeSelect from './TreeSelect.vue'

const { errors, mountTree } = useStrictHarness()
const items = [{ id: 'a', label: 'A' }]
const tree = (props: Record<string, unknown> = {}) => h(TreeSelect, { items, ...props })

describe('TreeSelect contract', () => {
  it('throws when nothing names the trigger', async () => {
    await mountTree(() => tree())
    expect(errors).toHaveLength(1)
    expect(errors[0].name).toBe('ContractError')
    expect(errors[0].message).toContain('TreeSelect: needs an accessible name for its trigger')
  })
  it.each([
    ['aria-label', () => tree({ 'aria-label': 'Folder' })],
    ['aria-labelledby', () => [h('span', { id: 'n' }, 'Folder'), tree({ 'aria-labelledby': 'n' })]],
    ['a Field label', () => h(Field, { label: 'Folder' }, () => tree())],
    ['a wrapping label', () => h('label', null, ['Folder', tree()])],
  ])('accepts %s', async (_, root) => {
    await mountTree(root)
    expect(errors).toEqual([])
  })
  it('is silent with strict mode off', async () => {
    configureStrictMode('off')
    await mountTree(() => tree())
    expect(errors).toEqual([])
  })
  it('throws on a node without an id', async () => {
    await mountTree(() => tree({ 'aria-label': 'Folder', items: [{ id: '', label: 'No id' }] }))
    expect(errors[0].message).toContain('TreeSelect: every node needs a non-empty string `id`')
  })
  it('throws on a duplicate id, also inside a collapsed branch', async () => {
    await mountTree(() => tree({ 'aria-label': 'Folder', items: [{ id: 'a', label: 'A', children: [{ id: 'a', label: 'Again' }] }] }))
    expect(errors[0].message).toContain('node ids must be unique')
  })
})
