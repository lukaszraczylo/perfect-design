import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import Chip from './Chip.vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'

describe('Chip disabled semantics', () => {
  it('a role-less span has no aria-disabled', () => {
    const w = mount(Chip, { props: { label: 'Tag', disabled: true } })
    expect(w.attributes('role')).toBeUndefined()
    expect(w.attributes('aria-disabled')).toBeUndefined()
    expect(w.attributes('data-disabled')).toBeDefined()
  })
  it('a disabled removable chip is not a group and has no aria-disabled', () => {
    const w = mount(Chip, { props: { label: 'Tag', disabled: true, removable: true } })
    expect(w.attributes('role')).toBeUndefined()
    expect(w.attributes('aria-disabled')).toBeUndefined()
  })
})

describe('Chip labels and list semantics', () => {
  const remove = (props: Record<string, unknown>, provider: Record<string, unknown> = {}) =>
    mount(ConfigProvider, { props: provider, slots: { default: () => h(Chip, { label: 'Sample tag', removable: true, ...props }) } })
      .find('[data-slot="chip-remove"]')
      .attributes('aria-label')

  it('translates the remove button', () => {
    expect(remove({})).toBe('Remove Sample tag')
    expect(remove({}, { labels: { 'chip.remove': 'Retirer {label}' } })).toBe('Retirer Sample tag')
    expect(remove({ labels: { remove: 'Delete {label}' } })).toBe('Delete Sample tag')
  })

  it('keeps the list item role and moves the focus stop inside', async () => {
    const w = mount(Chip, { props: { as: 'li', removable: true, label: 'Sample tag' } })
    expect(w.element.tagName).toBe('LI')
    expect(w.attributes('role')).toBeUndefined()
    expect(w.attributes('tabindex')).toBeUndefined()
    const group = w.find('[data-slot="chip-group"]')
    expect(group.attributes('role')).toBe('group')
    expect(group.attributes('tabindex')).toBe('0')
    expect(group.attributes('aria-label')).toBe('Sample tag')
    await group.trigger('keydown', { key: 'Delete' })
    expect(w.emitted('remove')).toHaveLength(1)
  })
})

describe('Chip selection in forced colours', () => {
  it('fills the selected chip with the system highlight', () => {
    expect(mount(Chip, { props: { label: 'Sample', selectable: true, selected: true } }).classes()).toEqual(
      expect.arrayContaining(['forced-colors:data-selected:bg-[Highlight]', 'forced-colors:data-selected:text-[HighlightText]', 'forced-colors:data-selected:forced-color-adjust-none']),
    )
  })
})
