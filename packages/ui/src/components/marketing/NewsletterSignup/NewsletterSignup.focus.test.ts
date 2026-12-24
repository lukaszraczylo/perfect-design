import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import NewsletterSignup from './NewsletterSignup.vue'

afterEach(() => {
  document.documentElement.removeAttribute('dir')
  document.body.innerHTML = ''
})

describe('NewsletterSignup while loading', () => {
  it('keeps the submit button focusable and does not submit twice', async () => {
    const w = mount(NewsletterSignup, { props: { title: 'Sample list' }, attachTo: document.body })
    const button = w.find<HTMLButtonElement>('button[type="submit"]')
    button.element.focus()
    await w.setProps({ status: 'loading' })
    expect(button.element.disabled).toBe(false)
    expect(button.attributes('aria-disabled')).toBe('true')
    button.element.click()
    await w.find('form').trigger('submit')
    expect(w.emitted('subscribe')).toBeUndefined()
  })
  it('renders inside a right-to-left page without forcing a direction', () => {
    document.documentElement.dir = 'rtl'
    const w = mount(NewsletterSignup, { props: { title: 'Sample list' }, attachTo: document.body })
    expect(w.html()).not.toContain('dir="ltr"')
  })
})
