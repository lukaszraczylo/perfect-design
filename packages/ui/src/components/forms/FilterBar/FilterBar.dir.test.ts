import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import FilterBar from './FilterBar.vue'

afterEach(() => {
  document.documentElement.dir = ''
  document.body.innerHTML = ''
})

const fields = [{ id: 'name', label: 'Name', type: 'text' as const }]

describe('FilterBar reading direction', () => {
  it.each([
    ['a right-to-left page', 'rtl', {}, 'rtl'],
    ['the prop over the page', 'rtl', { dir: 'ltr' as const }, 'ltr'],
    ['a left-to-right page', '', {}, 'ltr'],
  ])('follows %s in the portalled popover', async (_name, page, props, expected) => {
    document.documentElement.dir = page
    const w = mount(FilterBar, { props: { fields, ...props }, attachTo: document.body })
    await flushPromises()
    await w.find('[data-slot="filter-bar-add"]').trigger('click')
    await flushPromises()
    const content = document.querySelector('[data-slot="filter-bar-content"]')!
    expect(content.closest('[dir]:not(html)')?.getAttribute('dir') ?? null).toBe(expected)
    w.unmount()
  })
})
