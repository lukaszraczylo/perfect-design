import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import CtaBand from '../CtaBand/CtaBand.vue'
import Hero from '../Hero/Hero.vue'

const swaps = (el: { attributes: (n: string) => string | undefined }) => !!el.attributes('style')?.includes('--primary: var(--pd-on-band)')
const slots = { actions: () => 'Open the sample', form: () => 'form' }

describe('default Button on a primary band', () => {
  it('inverts the button in the CtaBand actions and form containers', () => {
    const w = mount(CtaBand, { props: { headline: 'Sample', variant: 'newsletter' }, slots })
    expect(swaps(w.find('[data-slot="cta-band-actions"]'))).toBe(true)
    expect(swaps(w.find('[data-slot="cta-band-form"]'))).toBe(true)
    expect(w.attributes('style')).toContain('--pd-band: var(--primary)')
  })
  it('leaves other tones alone', () => {
    const w = mount(CtaBand, { props: { headline: 'Sample', tone: 'muted' }, slots })
    expect(swaps(w.find('[data-slot="cta-band-actions"]'))).toBe(false)
  })
  it('inverts in an image-mode Hero without an image, and nowhere else', () => {
    const on = mount(Hero, { props: { title: 'Sample', background: 'image' }, slots })
    const off = mount(Hero, { props: { title: 'Sample' }, slots })
    expect(swaps(on.find('[data-slot="hero-actions"]'))).toBe(true)
    expect(swaps(off.find('[data-slot="hero-actions"]'))).toBe(false)
  })
})
