import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import ConfigProvider from '../ConfigProvider/ConfigProvider.vue'
import InfiniteScroll from './InfiniteScroll.vue'

afterEach(() => {
  document.body.innerHTML = ''
})

const german = { 'infiniteScroll.loading': 'Lädt', 'infiniteScroll.end': 'Ende', 'infiniteScroll.retry': 'Nochmal', 'infiniteScroll.error': 'Fehler' }
const states = [{ loading: true }, { finished: true }, { error: true }]

describe('InfiniteScroll labels', () => {
  it('reads a ConfigProvider', () => {
    const w = mount({ render: () => h(ConfigProvider, { labels: german }, () => states.map((s) => h(InfiniteScroll, { ...s, onLoad: () => {} }))) })
    for (const text of Object.values(german)) expect(w.text()).toContain(text)
  })
  it('lets the labels prop win over the provider', () => {
    const w = mount({
      render: () => h(ConfigProvider, { labels: german }, () => h(InfiniteScroll, { error: true, labels: { retry: 'Erneut' }, onLoad: () => {} })),
    })
    expect(w.text()).toContain('Erneut')
    expect(w.text()).toContain('Fehler')
  })
})

describe('InfiniteScroll retry focus', () => {
  const open = () => mount(InfiniteScroll, { props: { error: true, onLoad: () => {} }, attachTo: document.body })

  it('moves focus to the list when the focused retry button goes away', async () => {
    const w = open()
    const button = w.find<HTMLButtonElement>('[data-slot="infinite-scroll-retry"]').element
    button.focus()
    button.click()
    await w.setProps({ error: false, loading: true })
    expect(document.activeElement).toBe(w.element)
    w.element.dispatchEvent(new FocusEvent('blur'))
    await nextTick()
    expect(w.attributes('tabindex')).toBeUndefined()
    w.unmount()
  })
  it('leaves focus alone when it was elsewhere', async () => {
    const w = open()
    const outside = document.body.appendChild(document.createElement('button'))
    outside.focus()
    w.find<HTMLButtonElement>('[data-slot="infinite-scroll-retry"]').element.click()
    await w.setProps({ loading: true })
    expect(document.activeElement).toBe(outside)
    expect(w.attributes('tabindex')).toBeUndefined()
    w.unmount()
  })
})
