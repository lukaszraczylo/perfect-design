import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { configureStrictMode } from '../../../lib/contract'
import { ConfigProvider } from '../../layout/ConfigProvider'
import { toCsv } from './csv'
import DataTable from './DataTable.vue'
import type { DataTableColumn } from './types'

type Row = Record<string, unknown>
type W = VueWrapper<any>
let wrappers: W[] = []
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
  configureStrictMode('off')
})
const columns: DataTableColumn<Row>[] = [{ key: 'name', header: 'Name', sortable: true, rowHeader: true }]
const make = (n: number, from = 1): Row[] => Array.from({ length: n }, (_, i) => ({ id: from + i, name: `Item ${from + i}` }))
function mnt(props: Record<string, unknown>): W {
  const w = mount(DataTable as any, { props: { label: 'Sample items', columns, rows: [], ...props }, attachTo: document.body }) as W
  wrappers.push(w)
  return w
}
const names = (w: W) => w.findAll('[data-slot=data-table-row]').map((r) => r.text())
const pager = (w: W) => w.find('[data-slot=data-table-pager]')

describe('DataTable page while loading', () => {
  it('keeps a deep-linked page while loading with no rows', async () => {
    const w = mnt({ loading: true, pageSize: 10, page: 3 })
    await nextTick()
    expect(w.emitted('update:page')).toBeUndefined()
    await w.setProps({ loading: false, rows: make(30) })
    expect(w.emitted('update:page')).toBeUndefined()
    expect(names(w)[0]).toBe('Item 21')
  })
  it('clamps once loading ends with fewer rows', async () => {
    const w = mnt({ loading: true, pageSize: 10, page: 3 })
    await w.setProps({ loading: false, rows: make(5) })
    expect(w.emitted('update:page')).toEqual([[1]])
  })
})

describe('DataTable server mode', () => {
  const server = { manualPagination: true, manualSort: true, pageSize: 10, page: 2, totalRows: 95 }
  it('shows the given page without slicing and counts from totalRows', () => {
    const w = mnt({ ...server, rows: make(10, 11) })
    expect(names(w)).toHaveLength(10)
    expect(names(w)[0]).toBe('Item 11')
    expect(pager(w).text()).toContain('Showing 11–20 of 95')
    expect(pager(w).text()).toContain('Page 2 of 10')
    expect(w.emitted('update:page')).toBeUndefined()
  })
  it('keeps server order and only reports the sort', async () => {
    const w = mnt({ ...server, rows: [{ id: 1, name: 'b' }, { id: 2, name: 'a' }] })
    await w.find('[data-slot=sort-header-button]').trigger('click')
    expect(w.emitted('update:sort')).toEqual([[{ key: 'name', direction: 'asc' }]])
    expect(names(w)).toEqual(['b', 'a'])
    expect(w.find('th[aria-sort]').attributes('aria-sort')).toBe('ascending')
  })
  it('keeps the pager, disabled, while the next page loads', async () => {
    const w = mnt({ ...server, rows: make(10, 11) })
    await w.setProps({ loading: true, rows: [] })
    expect(pager(w).exists()).toBe(true)
    expect(pager(w).findAll('button').every((b) => b.attributes('disabled') !== undefined)).toBe(true)
    expect(w.findAll('[data-slot=data-table-skeleton-row]')).toHaveLength(10)
  })
  it('clamps the page to totalRows', () => {
    const w = mnt({ ...server, page: 40, rows: [] })
    expect(w.emitted('update:page')).toEqual([[10]])
  })
  it('moves through pages with the pager', async () => {
    const w = mnt({ ...server, rows: make(10, 11) })
    await pager(w).findAll('button')[1]!.trigger('click')
    expect(w.emitted('update:page')).toEqual([[3]])
  })
  it('requires totalRows with manualPagination', async () => {
    configureStrictMode('throw')
    const errors: string[] = []
    const Host = defineComponent({
      errorCaptured: (e) => {
        errors.push(String(e))
        return false
      },
      render: () => h(DataTable as any, { label: 'x', columns, rows: make(2), manualPagination: true, pageSize: 2 }),
    })
    wrappers.push(mount(Host) as W)
    await new Promise((r) => setTimeout(r, 0))
    expect(errors.join()).toContain('totalRows')
  })
})

describe('DataTable strings', () => {
  it('takes pager, selection and sort text from labels', async () => {
    const w = mnt({
      rows: make(3), selectable: true, pageSize: 2, sort: { key: 'name', direction: 'asc' },
      labels: { pagination: 'Seiten', summary: '{from}-{to} von {total}', previous: 'Zurück', next: 'Weiter', page: 'Seite {page}/{pages}', selectAllRows: 'Alle', selectRow: 'Wähle {row}', sortedAscending: 'Nach {column}' },
    })
    expect(pager(w).attributes('aria-label')).toBe('Seiten')
    expect(pager(w).text()).toContain('1-2 von 3')
    expect(pager(w).text()).toContain('Seite 1/2')
    expect(pager(w).findAll('button').map((b) => b.text())).toEqual(['Zurück', 'Weiter'])
    expect(w.find('[data-slot=data-table-select-all]').attributes('aria-label')).toBe('Alle')
    expect(w.find('[data-slot=data-table-select-row]').attributes('aria-label')).toBe('Wähle Item 1')
    expect(w.find('[data-slot=data-table-sort-status]').text()).toBe('Nach Name')
  })
  it('reads a ConfigProvider and groups numbers for the locale', () => {
    const Host = defineComponent({
      render: () => h(ConfigProvider, { locale: 'de-DE', labels: { 'dataTable.previous': 'Zurück' } }, () => h(DataTable as any, { label: 'x', columns, rows: make(1200), pageSize: 1000 })),
    })
    const w = mount(Host) as W
    wrappers.push(w)
    expect(pager(w).text()).toContain('Showing 1–1.000 of 1.200')
    expect(pager(w).text()).toContain('Zurück')
  })
  it('accepts start and end alignment', () => {
    const w = mnt({ columns: [{ key: 'name', header: 'Name', align: 'end' }], rows: make(1) })
    expect(w.find('th').classes()).toContain('text-end')
    expect(w.find('td').classes()).toContain('tabular-nums')
  })
})

describe('toCsv', () => {
  type R = { id: number; name: string; total: number; at: Date | null }
  const cols: DataTableColumn<R>[] = [
    { key: 'name', header: 'Name' },
    { key: 'sum', header: 'Sum', accessor: (r) => r.total * 2 },
    { key: 'at', header: 'At' },
    { key: 'menu', header: 'Actions', actions: true },
  ]
  const rows: R[] = [
    { id: 1, name: '=HYPERLINK("x")', total: -2, at: new Date('2026-01-02T00:00:00Z') },
    { id: 2, name: 'a,b "c"\nd', total: 3, at: null },
  ]
  it('writes headers and accessor values, quotes and neutralises formulas', () => {
    expect(toCsv(cols, rows)).toBe('Name,Sum,At\r\n"\'=HYPERLINK(""x"")",-4,2026-01-02T00:00:00.000Z\r\n"a,b ""c""\nd",6,')
  })
  it('limits to the selected rows and takes another delimiter', () => {
    expect(toCsv(cols, rows, { selected: [2], delimiter: ';' })).toBe('Name;Sum;At\r\n"a,b ""c""\nd";6;')
    expect(toCsv(cols, rows, { selected: [] })).toBe('Name,Sum,At')
  })
  it('keeps formulas when asked', () => {
    expect(toCsv([cols[0]!], [rows[0]!], { neutralizeFormulas: false })).toBe('Name\r\n"=HYPERLINK(""x"")"')
  })
  it('writes objects as JSON and copes with missing input', () => {
    expect(toCsv([{ key: 'o', header: 'O' }], [{ o: { a: 1 } }])).toBe('O\r\n"{""a"":1}"')
    expect(toCsv(undefined as never, undefined as never)).toBe('')
  })
})
