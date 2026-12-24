import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import BillingToggle from './BillingToggle.vue'

afterEach(() => {
  document.documentElement.removeAttribute('dir')
  document.body.innerHTML = ''
})

const press = async (key: string, value: 'monthly' | 'yearly') => {
  const w = mount(BillingToggle, { props: { modelValue: value }, attachTo: document.body })
  await w.find(`[data-value="${value}"]`).trigger('keydown', { key })
  return w.emitted('update:modelValue')?.[0]?.[0]
}

describe('BillingToggle arrow keys', () => {
  it('follows the visual order on a left-to-right page', async () => {
    expect(await press('ArrowRight', 'monthly')).toBe('yearly')
  })
  it('swaps the horizontal pair on a right-to-left page', async () => {
    document.documentElement.dir = 'rtl'
    document.documentElement.style.direction = 'rtl'
    expect(await press('ArrowLeft', 'monthly')).toBe('yearly')
    expect(await press('ArrowRight', 'yearly')).toBe('monthly')
    document.documentElement.style.direction = ''
  })
  it('keeps the vertical keys on a right-to-left page', async () => {
    document.documentElement.dir = 'rtl'
    document.documentElement.style.direction = 'rtl'
    expect(await press('ArrowDown', 'monthly')).toBe('yearly')
    document.documentElement.style.direction = ''
  })
})
