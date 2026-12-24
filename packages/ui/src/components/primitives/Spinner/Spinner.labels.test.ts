import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, type Component } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import Progress from '../Progress/Progress.vue'
import ProgressRing from '../ProgressRing/ProgressRing.vue'
import StatusBadge from '../StatusBadge/StatusBadge.vue'
import Spinner from './Spinner.vue'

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

describe('translatable default names', () => {
  it.each([
    ['spinner.label', Spinner, '[data-slot=spinner]'],
    ['progress.label', Progress, '[data-slot=progress]'],
    ['progressRing.label', ProgressRing, '[data-slot=progress-ring]'],
  ] as const)('%s', (key, component, selector) => {
    expect(translated({ [key]: 'Lokal' }, component).find(selector).attributes('aria-label')).toBe('Lokal')
  })

  it('a label prop wins', () => {
    expect(translated({ 'spinner.label': 'Lokal' }, Spinner, { label: 'Saving' }).find('svg').attributes('aria-label')).toBe('Saving')
  })

  it.each([null, '', ' _ ', 'unknown'])('statusBadge.unknown for %j', (status) => {
    expect(translated({ 'statusBadge.unknown': 'Unbekannt' }, StatusBadge, { status }).text()).toBe('Unbekannt')
  })

  it('leaves real statuses and explicit labels alone', () => {
    expect(translated({ 'statusBadge.unknown': 'Unbekannt' }, StatusBadge, { status: 'failed' }).text()).toBe('Failed')
    wrapper!.unmount()
    expect(translated({ 'statusBadge.unknown': 'Unbekannt' }, StatusBadge, { label: 'None' }).text()).toBe('None')
  })
})
