import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { h } from 'vue'
import FilterBar from './FilterBar.vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import type { FilterField } from './types'

const fields: FilterField[] = [{ id: 'tag', label: 'Tag', type: 'multi-select', options: [{ value: 'a', label: 'A' }] }]
afterEach(() => (document.body.innerHTML = ''))

describe('FilterBar translation and focus', () => {
  it('reads filterBar.* from a ConfigProvider, and the prop wins', () => {
    const items = [{ id: '1', field: 'tag', operator: 'in', value: ['a'] }]
    const w = mount({
      render: () =>
        h(ConfigProvider, { labels: { 'filterBar.add': 'Filtern', 'filterBar.clear': 'Leeren', 'filterBar.operators.in': 'ist in' } }, { default: () => h(FilterBar, { fields, defaultValue: items as never, labels: { clear: 'Weg' } }) }),
    })
    expect(w.find('[data-slot=filter-bar-add]').text()).toBe('Filtern')
    expect(w.find('[data-slot=filter-bar-clear]').text()).toBe('Weg')
    expect(w.text()).toContain('Tag ist in A')
  })

  it('moves focus to the first checkbox when an empty multi-select is applied', async () => {
    const w = mount(FilterBar, { props: { fields }, attachTo: document.body })
    await w.find('[data-slot=filter-bar-add]').trigger('click')
    await flushPromises()
    ;(document.querySelector('[data-slot=filter-bar-form]') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(document.activeElement?.getAttribute('role')).toBe('checkbox')
    w.unmount()
  })
})
