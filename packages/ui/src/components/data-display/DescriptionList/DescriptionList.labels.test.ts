import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { ConfigProvider } from '../../layout/ConfigProvider'
import DescriptionItem from './DescriptionItem.vue'
import DescriptionList from './DescriptionList.vue'
import DetailField from './DetailField.vue'

const names = (w: ReturnType<typeof mount>) => w.findAll('[data-slot=copy-button]').map((b) => b.attributes('aria-label'))

describe('DescriptionList copy button text', () => {
  const tree = (labels?: Record<string, string>) => () =>
    h('div', [
      h(DescriptionList, () => [h(DescriptionItem, { term: 'Region', copyable: true, labels }, () => 'x'), h(DescriptionItem, { copyable: true, labels }, { term: () => 'Zone', default: () => 'y' })]),
      h(DetailField, { label: 'Host', value: 'z', copyable: true, labels }),
    ])
  it('defaults to English', () => {
    expect(names(mount(defineComponent({ render: tree() })))).toEqual(['Copy Region', 'Copy value', 'Copy Host'])
  })
  it('takes the labels prop', () => {
    const w = mount(defineComponent({ render: tree({ copy: '{term} kopieren', copyValue: 'Wert kopieren' }) }))
    expect(names(w)).toEqual(['Region kopieren', 'Wert kopieren', 'Host kopieren'])
  })
  it('reads a ConfigProvider', () => {
    const w = mount(defineComponent({ render: () => h(ConfigProvider, { labels: { 'descriptionList.copy': 'Copiar {term}' } }, tree()) }))
    expect(names(w)).toEqual(['Copiar Region', 'Copy value', 'Copiar Host'])
  })
})
