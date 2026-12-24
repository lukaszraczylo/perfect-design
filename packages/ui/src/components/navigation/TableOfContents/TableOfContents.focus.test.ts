import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, type Component } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import TableOfContents from './TableOfContents.vue'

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

describe('TableOfContents focus and labels', () => {
  const items = [{ id: 'sample-part', label: 'Part' }]
  const heading = () => {
    const el = document.body.appendChild(document.createElement('h2'))
    el.id = 'sample-part'
    return el
  }

  it('moves focus into the section on click', async () => {
    const el = heading()
    wrapper = mount(TableOfContents, { props: { items }, attachTo: document.body }) as VueWrapper
    await wrapper.find('a').trigger('click')
    expect(document.activeElement).toBe(el)
    expect(el.getAttribute('tabindex')).toBe('-1')
  })

  it('keeps an existing tabindex', async () => {
    const el = heading()
    el.tabIndex = 0
    wrapper = mount(TableOfContents, { props: { items }, attachTo: document.body }) as VueWrapper
    await wrapper.find('a').trigger('click')
    expect(el.getAttribute('tabindex')).toBe('0')
  })

  it('translates the title and the fallback name', () => {
    const w = translated({ 'tableOfContents.title': 'Inhalt' }, TableOfContents, { items })
    expect(w.find('nav').attributes('aria-label')).toBe('Inhalt')
    expect(w.text()).toContain('Inhalt')
    w.unmount()
    const hidden = translated({ 'tableOfContents.label': 'Verzeichnis' }, TableOfContents, { items, title: '' })
    expect(hidden.find('nav').attributes('aria-label')).toBe('Verzeichnis')
    expect(hidden.find('[data-slot=table-of-contents-title]').exists()).toBe(false)
  })
})
