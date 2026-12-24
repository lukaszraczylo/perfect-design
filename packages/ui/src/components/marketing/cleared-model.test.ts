import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import type { Component } from 'vue'
import BeforeAfter from './BeforeAfter/BeforeAfter.vue'
import CookieConsent from './CookieConsent/CookieConsent.vue'
import InstallTabs from './InstallTabs/InstallTabs.vue'
import SiteHeader from './SiteHeader/SiteHeader.vue'

afterEach(() => (document.body.innerHTML = ''))

const images = { before: { src: 'data:,a', alt: 'before' }, after: { src: 'data:,b', alt: 'after' } }
const tabs = [
  { label: 'npm', command: 'npm i x' },
  { label: 'pnpm', command: 'pnpm add x' },
]
const categories = [{ id: 'analytics', label: 'Analytics' }]

const CASES: [string, Component, Record<string, unknown>, unknown, (root: Element) => unknown, unknown][] = [
  ['BeforeAfter', BeforeAfter, { ...images }, 80, (r) => r.querySelector('[role=slider]')!.getAttribute('aria-valuenow'), '50'],
  ['InstallTabs', InstallTabs, { tabs }, 1, (r) => r.querySelector('[role=tab][aria-selected=true]')!.textContent!.trim(), 'npm'],
  ['SiteHeader', SiteHeader, { brand: 'Kestrel Freight', links: [{ label: 'Docs', href: '/docs' }] }, true, (r) => r.querySelector('[aria-expanded]')!.getAttribute('aria-expanded'), 'false'],
  ['CookieConsent', CookieConsent, { categories, variant: 'inline', description: 'We store a choice.' }, { analytics: true }, (r) => r.ownerDocument.querySelector('[role=switch]')?.getAttribute('aria-checked'), 'false'],
]

describe.each(CASES)('%s', (_name, control, props, value, shown, empty) => {
  it('forgets its own value when the parent clears the model to undefined', async () => {
    const w = mount(control, { props: { ...props, modelValue: value }, attachTo: document.body })
    await flushPromises()
    await w.setProps({ modelValue: undefined })
    await flushPromises()
    expect(shown(document.body)).toBe(empty)
    w.unmount()
  })
})
