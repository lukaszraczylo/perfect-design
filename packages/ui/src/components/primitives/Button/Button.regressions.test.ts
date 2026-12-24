import { describe, expect, it , vi } from 'vitest'
import { mount } from '@vue/test-utils'
import Button from './Button.vue'

describe('Button loading accessible name', () => {
  it('keeps the original label as the name: spinner is decorative, aria-busy set', () => {
    const w = mount(Button, { props: { loading: true }, slots: { default: 'Save' } })
    const spinner = w.find('[data-slot="spinner"]')
    expect(spinner.attributes('aria-hidden')).toBe('true')
    expect(spinner.attributes('role')).toBeUndefined()
    expect(spinner.attributes('aria-label')).toBeUndefined()
    expect(w.text()).toBe('Save')
    expect(w.attributes('aria-busy')).toBe('true')
  })
})

describe('Button asChild, icon loading and focus', () => {
  const link = (props: Record<string, unknown>) => mount(Button, { props: { asChild: true, ...props }, slots: { default: '<a href="/x">Go</a>' } })

  it('marks a disabled link child as aria-disabled, without button attributes', () => {
    const w = link({ disabled: true })
    expect(w.element.tagName).toBe('A')
    expect(w.attributes('aria-disabled')).toBe('true')
    expect(w.attributes('disabled')).toBeUndefined()
    expect(w.attributes('type')).toBeUndefined()
  })

  it('keeps native attributes on a button child', () => {
    const w = mount(Button, { props: { asChild: true, disabled: true }, slots: { default: '<button>Go</button>' } })
    expect(w.attributes('disabled')).toBeDefined()
    expect(w.attributes('type')).toBe('button')
    expect(w.attributes('aria-disabled')).toBeUndefined()
  })

  it('shows only the spinner in a loading icon button', () => {
    const w = mount(Button, {
      props: { size: 'icon', loading: true },
      attrs: { 'aria-label': 'Add' },
      slots: { default: '<svg data-test="glyph" />', 'icon-end': '<svg data-test="end" />' },
    })
    expect(w.findAll('svg')).toHaveLength(1)
    expect(w.find('[data-test]').exists()).toBe(false)
  })

  it('keeps focus while loading when asked, and still blocks clicks', async () => {
    const onClick = vi.fn()
    const w = mount(Button, { props: { loading: true, focusableWhileLoading: true }, attrs: { onClick }, slots: { default: 'Save' }, attachTo: document.body })
    expect(w.attributes('disabled')).toBeUndefined()
    expect(w.attributes('aria-disabled')).toBe('true')
    await w.trigger('click')
    expect(onClick).not.toHaveBeenCalled()
    await w.setProps({ disabled: true })
    expect(w.attributes('disabled')).toBeDefined()
    w.unmount()
  })
})
