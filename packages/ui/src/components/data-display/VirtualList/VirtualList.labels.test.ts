import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import Table from '../Table/Table.vue'
import TableBody from '../Table/TableBody.vue'
import TableEmpty from '../Table/TableEmpty.vue'
import VirtualList from './VirtualList.vue'

afterEach(() => {
  document.documentElement.dir = ''
})

const provide = (labels: Record<string, string>, child: () => ReturnType<typeof h>) => mount(ConfigProvider as any, { props: { labels }, slots: { default: child } })
const list = () => h(VirtualList as any, { items: [], itemHeight: 24, height: 100, label: 'Sample list' })
const table = () => h(Table, { label: 'Sample' }, { default: () => h(TableBody, null, { default: () => h(TableEmpty) }) })

describe('empty texts', () => {
  it('keeps the English defaults, also on a right-to-left page', () => {
    document.documentElement.dir = 'rtl'
    expect(mount({ render: list }).text()).toBe('No items')
    expect(mount({ render: table }).text()).toBe('No results')
  })
  it('takes the texts of a ConfigProvider', () => {
    expect(provide({ 'virtualList.empty': 'Brak pozycji' }, list).text()).toBe('Brak pozycji')
    expect(provide({ 'table.empty': 'Brak wyników' }, table).text()).toBe('Brak wyników')
  })
})
