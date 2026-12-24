import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import DataTable from './DataTable.vue'

type W = VueWrapper<any>
let wrappers: W[] = []
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
  document.documentElement.dir = ''
})
const columns = [{ key: 'name', header: 'Name' }]
const rowsOf = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i, name: `Item ${i}` }))
function mnt(props: Record<string, unknown>): W {
  const w = mount(DataTable as any, { props: { columns, label: 'Sample', ...props }, attachTo: document.body }) as W
  wrappers.push(w)
  return w
}
const flush = async () => {
  await nextTick()
  await nextTick()
}
const bodyRows = (w: W) => w.findAll('[data-slot=data-table-row]')
const headerBox = (w: W) => w.find<HTMLInputElement>('[data-slot=data-table-select-all]')
const bar = (w: W) => w.find('[data-slot=data-table-select-matching]')

describe('DataTable windowAfter', () => {
  it('renders every row by default', () => {
    const w = mnt({ rows: rowsOf(600) })
    expect(bodyRows(w)).toHaveLength(600)
    expect(w.find('table').attributes('aria-rowcount')).toBeUndefined()
  })
  it('keeps the rows in view, counts all of them and follows the scroll', async () => {
    const w = mnt({ rows: rowsOf(2000), windowAfter: 100 })
    await flush()
    expect(bodyRows(w).length).toBeLessThan(80)
    expect(w.find('table').attributes('aria-rowcount')).toBe('2001')
    expect(bodyRows(w)[0]!.attributes('aria-rowindex')).toBe('2')
    const box = w.find('[data-slot=table-container]')
    expect(box.classes()).toContain('max-h-screen')
    ;(box.element as HTMLElement).scrollTop = 45000
    await box.trigger('scroll')
    expect(w.text()).toContain('Item 1000')
    expect(w.text()).not.toContain('Item 500')
    expect(w.findAll('[data-slot=data-table-spacer]').length).toBeGreaterThan(0)
  })
  it('moves to the last row with End on a navigable table', async () => {
    const w = mnt({ rows: rowsOf(2000), windowAfter: 100, activeKey: null })
    await flush()
    await bodyRows(w)[0]!.trigger('keydown', { key: 'End' })
    await flush()
    expect(document.activeElement?.textContent).toContain('Item 1999')
  })
})

describe('DataTable select all matching', () => {
  it('offers nothing by default', async () => {
    const w = mnt({ rows: rowsOf(12), pageSize: 5, selectable: true })
    await headerBox(w).trigger('change')
    expect(bar(w).exists()).toBe(false)
  })
  it('selects every row on all pages, then clears', async () => {
    const w = mnt({ rows: rowsOf(12), pageSize: 5, selectable: true, selectAllMatching: true })
    await headerBox(w).trigger('change')
    expect(bar(w).text()).toContain('5 rows on this page are selected.')
    await bar(w).find('button').trigger('click')
    expect((w.emitted('update:selected')!.at(-1) as [number[]])[0]).toHaveLength(12)
    expect(w.emitted('update:allMatching')!.at(-1)).toEqual([true])
    expect(bar(w).text()).toContain('All 12 rows are selected.')
    await bar(w).find('button').trigger('click')
    expect(w.emitted('update:selected')!.at(-1)).toEqual([[]])
    expect(w.emitted('update:allMatching')!.at(-1)).toEqual([false])
    expect(bar(w).exists()).toBe(false)
  })
  it('with server paging raises the flag, checks the next page and ends it when a row is unchecked', async () => {
    const w = mnt({ rows: rowsOf(5), pageSize: 5, totalRows: 40, manualPagination: true, selectable: true, selectAllMatching: true })
    await headerBox(w).trigger('change')
    await bar(w).find('button').trigger('click')
    expect(w.emitted('update:allMatching')!.at(-1)).toEqual([true])
    await w.setProps({ rows: rowsOf(10).slice(5), page: 2 })
    expect(headerBox(w).element.checked).toBe(true)
    await w.find<HTMLInputElement>('[data-slot=data-table-select-row]').trigger('change')
    expect(w.emitted('update:allMatching')!.at(-1)).toEqual([false])
    expect(w.emitted('update:selected')!.at(-1)).toEqual([[6, 7, 8, 9]])
  })
})

describe('DataTable select all matching after a change', () => {
  it('ends on a new total from the server and survives a page change, a sort and a reload', async () => {
    const w = mnt({ columns: [{ key: 'name', header: 'Name', sortable: true }], rows: rowsOf(5), pageSize: 5, totalRows: 40, manualSort: true, manualPagination: true, selectable: true, selectAllMatching: true })
    await headerBox(w).trigger('change')
    await bar(w).find('button').trigger('click')
    await w.setProps({ loading: true, totalRows: undefined, page: 2 })
    await w.setProps({ loading: false, totalRows: 40, sort: { key: 'name', direction: 'desc' } })
    expect(w.emitted('update:allMatching')).toEqual([[true]])
    await w.setProps({ totalRows: 12, page: 1 })
    expect(w.emitted('update:allMatching')).toEqual([[true], [false]])
  })
  it('ends when a row is unchecked while the app binds both models', async () => {
    const selected = ref<number[]>([])
    const allMatching = ref(false)
    const w = mount(
      defineComponent(() => () => h(DataTable as any, { columns, label: 'Sample', rows: rowsOf(12), pageSize: 5, selectable: true, selectAllMatching: true, selected: selected.value, 'onUpdate:selected': (v: number[]) => (selected.value = v), allMatching: allMatching.value, 'onUpdate:allMatching': (v: boolean) => (allMatching.value = v) })),
      { attachTo: document.body },
    ) as W
    wrappers.push(w)
    await headerBox(w).trigger('change')
    await bar(w).find('button').trigger('click')
    await w.find<HTMLInputElement>('[data-slot=data-table-select-row]').trigger('change')
    expect([selected.value.length, allMatching.value]).toEqual([11, false])
  })
})

describe('DataTable while loading', () => {
  it('cannot select rows that are not shown', () => {
    const w = mnt({ rows: rowsOf(3), selectable: true, loading: true, layout: 'cards' })
    for (const box of w.findAll<HTMLInputElement>('input[type=checkbox]')) expect(box.element.disabled).toBe(true)
  })
})

describe('DataTable right to left', () => {
  it('keeps the logical markup on a right-to-left page', () => {
    document.documentElement.dir = 'rtl'
    const w = mnt({ rows: rowsOf(3), pageSize: 2, selectable: true })
    expect(w.find('[data-slot=data-table]').attributes('dir')).toBeUndefined()
    expect(bodyRows(w)).toHaveLength(2)
  })
})
