import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import Combobox from './Combobox.vue'

afterEach(() => (document.body.innerHTML = ''))

describe('Combobox with a controlled open state', () => {
  it('stays closed until the parent opens it', async () => {
    const w = mount(Combobox, { props: { open: false, options: [{ value: 'a', label: 'A' }] }, attrs: { 'aria-label': 'Pick' }, attachTo: document.body })
    await flushPromises()
    await w.find('[data-slot="combobox-trigger"]').trigger('click')
    await flushPromises()
    expect(w.emitted('update:open')?.at(-1)).toEqual([true])
    expect(w.find('input').attributes('aria-expanded')).toBe('false')
    await w.setProps({ open: true })
    await flushPromises()
    expect(w.find('input').attributes('aria-expanded')).toBe('true')
    w.unmount()
  })
})
