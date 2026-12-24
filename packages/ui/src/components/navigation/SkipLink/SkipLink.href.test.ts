import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, type Component } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import SkipLink from './SkipLink.vue'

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

describe('SkipLink href and label', () => {
  it('drops a script href', () => {
    wrapper = mount(SkipLink, { props: { href: 'javascript:alert(1)' } }) as VueWrapper
    expect(wrapper.attributes('href')).toBeUndefined()
  })

  it('translates the default text', () => {
    expect(translated({ 'skipLink.text': 'Zum Inhalt' }, SkipLink).find('a').text()).toBe('Zum Inhalt')
  })
})
