import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SearchInput from './SearchInput.vue'

const make = () => mount(SearchInput, { props: { 'aria-label': 'Search', modelValue: 'とう' } as never })

describe('SearchInput and IME composition', () => {
  it.each([{ isComposing: true }, { keyCode: 229 }])('keeps the text on an Escape that cancels composition (%o)', async (init) => {
    const w = make()
    await w.find('input').trigger('keydown', { key: 'Escape', ...init })
    expect((w.find('input').element as HTMLInputElement).value).toBe('とう')
    expect(w.emitted('clear')).toBeUndefined()
  })

  it('waits for the composition to end before `search`', async () => {
    const w = mount(SearchInput, { props: { 'aria-label': 'Search' } as never })
    const el = w.find('input').element as HTMLInputElement
    el.value = 'とう'
    el.dispatchEvent(new InputEvent('input', { isComposing: true }))
    expect(w.emitted('search')).toBeUndefined()
    expect(w.emitted('update:modelValue')).toEqual([['とう']])
    el.dispatchEvent(new CompositionEvent('compositionend'))
    expect(w.emitted('search')).toEqual([['とう']])
  })
})
