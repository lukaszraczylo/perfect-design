import { flushPromises, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import { MultiSelect } from '.'

afterEach(() => (document.body.innerHTML = ''))
const options = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
  { value: 'c', label: 'Gamma' },
]
const mountIt = (props: Record<string, unknown> = {}) => mount(MultiSelect, { props: { options, ...props }, attrs: { 'aria-label': 'Items' }, attachTo: document.body })
const open = (w: ReturnType<typeof mountIt>) => w.find('[data-slot=multi-select-trigger]').trigger('click')
const rows = (root: ParentNode = document.body) => [...root.querySelectorAll('[data-slot=multi-select-option]')].map((o) => o.textContent!.trim())
const search = (w: ReturnType<typeof mountIt>, text: string) => w.find('[data-slot=multi-select-search-input]').setValue(text)

describe('MultiSelect search and large lists', () => {
  it('emits update:searchTerm and keeps the given options with ignoreFilter', async () => {
    const w = mountIt({ ignoreFilter: true })
    await open(w)
    await search(w, 'ACC-42')
    expect(rows()).toHaveLength(3)
    expect(w.emitted('update:searchTerm')).toEqual([['ACC-42']])
  })

  it('keeps the label of a selected option that leaves the server result', async () => {
    const w = mountIt({ ignoreFilter: true, modelValue: ['b'] })
    await w.setProps({ options: [{ value: 'z', label: 'Zeta' }] })
    expect(w.find('[data-slot=multi-select-chip]').text()).toBe('Beta')
  })

  it('shows loading and error text instead of the empty text', async () => {
    const w = mountIt({ options: [], loading: true })
    await open(w)
    expect(w.text()).toContain('Loading options')
    expect(w.text()).not.toContain('No results found')
    await w.setProps({ loading: false, loadError: true })
    expect(w.text()).toContain('Could not load options')
    expect(w.text()).not.toContain('No results found')
  })

  it('renders at most limit options and says how many are left', async () => {
    const w = mountIt({ limit: 1 })
    await open(w)
    expect(rows()).toEqual(['Alpha'])
    expect(w.find('[data-slot=multi-select-more]').text()).toBe('2 more options not shown')
    await search(w, 'gam')
    expect(rows()).toEqual(['Gamma'])
    expect(w.find('[data-slot=multi-select-more]').exists()).toBe(false)
  })

  it('groups options and moves through them in the shown order', async () => {
    const w = mountIt({ options: [{ value: 'a', label: 'A', group: 'One' }, { value: 'b', label: 'B' }, { label: 'Two', options: [{ value: 'c', label: 'C' }] }] })
    await open(w)
    expect([...document.querySelectorAll('[data-slot=multi-select-group-label]')].map((l) => l.textContent)).toEqual(['One', 'Two'])
    expect(document.querySelector('[data-slot=multi-select-group]')!.getAttribute('role')).toBe('group')
    const input = w.find('[data-slot=multi-select-search-input]')
    await input.trigger('keydown', { key: 'ArrowDown' })
    await input.trigger('keydown', { key: 'Enter' })
    expect(w.emitted('update:modelValue')).toEqual([[['b']]])
  })

  it('takes plural forms for the result and limit announcements', async () => {
    const w = mount(
      {
        components: { ConfigProvider, MultiSelect },
        data: () => ({ options }),
        template: `<ConfigProvider :labels="{ 'multiSelect.available': '{count} opcji', 'multiSelect.availableOne': '{count} opcja', 'multiSelect.selected': '{count} z {max}' }"><MultiSelect aria-label="Items" :options="options" :max="2" /></ConfigProvider>`,
      },
      { attachTo: document.body },
    )
    await w.find('[data-slot=multi-select-trigger]').trigger('click')
    expect(w.find('[data-slot=multi-select-limit]').text()).toBe('0 z 2')
    await w.find('[data-slot=multi-select-search-input]').setValue('alp')
    expect(w.find('[data-slot=multi-select-status]').text()).toBe('1 opcja')
  })

  it('does not submit while disabled', () => {
    const w = mount({ components: { MultiSelect }, template: `<form><MultiSelect disabled name="m" aria-label="M" :options="[{ value: 'a', label: 'A' }]" :model-value="['a']" /></form>` }, { attachTo: document.body })
    expect([...new FormData(w.element as HTMLFormElement)]).toEqual([])
  })

  it('portals the panel on request and still selects and closes', async () => {
    const w = mountIt({ portal: true })
    await open(w)
    await flushPromises()
    expect(document.activeElement?.getAttribute('data-slot')).toBe('multi-select-search-input')
    const panel = document.querySelector('[data-slot=multi-select-content]')!
    expect(w.element.contains(panel)).toBe(false)
    ;(panel.querySelector('[data-slot=multi-select-option]') as HTMLElement).click()
    expect(w.emitted('update:modelValue')).toEqual([[['a']]])
    panel.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()
    expect(w.find('[data-slot=multi-select-trigger]').attributes('aria-expanded')).toBe('true')
    panel.querySelector('input')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(w.find('[data-slot=multi-select-trigger]').attributes('aria-expanded')).toBe('false')
    w.unmount()
  })
})
