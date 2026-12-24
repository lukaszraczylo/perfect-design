import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import ConfigProvider from './ConfigProvider.vue'
import { useConfigText } from './config'

const Sample = defineComponent({
  props: { closeLabel: String, openLabel: String },
  setup(props) {
    const text = useConfigText('sample', props, { closeLabel: 'Close', openLabel: 'Open' })
    return () => h('i', `${text.value.closeLabel}|${text.value.openLabel}`)
  },
})

describe('useConfigText', () => {
  it.each([
    ['the default without a provider or a prop', undefined, {}, 'Close|Open'],
    ['the provider text over the default', { 'sample.closeLabel': 'Schließen' }, {}, 'Schließen|Open'],
    ['the prop over the provider', { 'sample.closeLabel': 'Schließen' }, { closeLabel: 'Shut' }, 'Shut|Open'],
    ['an empty prop as the choice of the app', { 'sample.closeLabel': 'Schließen' }, { closeLabel: '' }, '|Open'],
    ['an undefined prop as not set', { 'sample.closeLabel': 'Schließen' }, { closeLabel: undefined }, 'Schließen|Open'],
  ])('uses %s', (_name, labels, props, expected) => {
    const w = mount(ConfigProvider, { props: { labels }, slots: { default: () => h(Sample, props) } })
    expect(w.find('i').text()).toBe(expected)
  })

  it('follows a change of the provider and of the prop', async () => {
    const Host = defineComponent({
      props: { labels: Object, closeLabel: String },
      setup: (p) => () => h(ConfigProvider, { labels: p.labels }, { default: () => h(Sample, { closeLabel: p.closeLabel }) }),
    })
    const w = mount(Host, { props: { labels: { 'sample.closeLabel': 'Fermer' } } })
    expect(w.find('i').text()).toBe('Fermer|Open')
    await w.setProps({ labels: { 'sample.closeLabel': 'Cerrar' } })
    expect(w.find('i').text()).toBe('Cerrar|Open')
    await w.setProps({ closeLabel: 'Shut' })
    expect(w.find('i').text()).toBe('Shut|Open')
  })
})
