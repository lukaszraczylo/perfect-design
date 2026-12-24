import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, type Component } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import Stepper from './Stepper.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})
function translated(labels: Record<string, string>, component: Component, props: Record<string, unknown> = {}) {
  wrapper = mount(ConfigProvider, { props: { labels }, slots: { default: () => h(component, props) }, attachTo: document.body }) as VueWrapper
  return wrapper
}

describe('Stepper labels', () => {
  const steps = [{ title: 'A' }, { title: 'B', optional: true }, { title: 'C' }, { title: 'D', status: 'error' as const }]
  const labels = { 'stepper.complete': 'Fertig', 'stepper.current': 'Jetzt', 'stepper.upcoming': 'Später', 'stepper.error': 'Fehler', 'stepper.optional': 'Freiwillig', 'stepper.label': 'Ablauf' }

  it('takes every built-in string from the provider', () => {
    const w = translated(labels, Stepper, { steps, current: 1 })
    for (const text of ['Fertig:', 'Jetzt:', 'Später:', 'Fehler:', 'Freiwillig']) expect(w.text()).toContain(text)
    expect(w.find('ol').attributes('aria-label')).toBe('Ablauf')
  })

  it('lets the props win', () => {
    const w = translated(labels, Stepper, { steps, current: 1, label: 'Checkout', labels: { current: 'Now' } })
    expect(w.text()).toContain('Now:')
    expect(w.find('ol').attributes('aria-label')).toBe('Checkout')
  })
})
