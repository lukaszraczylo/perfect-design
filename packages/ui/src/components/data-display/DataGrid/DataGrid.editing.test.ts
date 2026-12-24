import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { ConfigProvider } from '../../layout/ConfigProvider'
import DataGrid from './DataGrid.vue'
import type { DataGridColumn } from './types'

type Row = Record<string, unknown>
type W = VueWrapper<any>
let wrappers: W[] = []
const settle = async () => {
  for (let i = 0; i < 3; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 0))
}
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
})
const columns: DataGridColumn<Row>[] = [
  { key: 'name', label: 'Name', editable: true, sortable: true },
  { key: 'qty', label: 'Quantity', type: 'number', editable: true, sortable: true },
]
function mnt(props: Record<string, unknown>, opts: Record<string, unknown> = {}): W {
  const w = mount(DataGrid as any, {
    props: { label: 'Sample items', columns, ...props, 'onUpdate:rows': (rows: Row[]) => w.setProps({ rows }) },
    attachTo: document.body,
    ...opts,
  }) as W
  wrappers.push(w)
  return w
}
const rows = () => [{ id: 'a', name: 'Alpha', qty: 1 }, { id: 'b', name: 'Beta', qty: 2 }]
const cell = (w: W, r: number, c: number) => w.find(`[data-row="${r}"][data-col="${c}"]`)
const editor = (w: W) => w.find('[data-slot=data-grid-editor]')
async function edit(w: W, r: number, c: number) {
  await cell(w, r, c).trigger('dblclick')
  await settle()
}
async function key(el: Element, k: string) {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })
  el.dispatchEvent(e)
  await settle()
  return e
}
const sortBy = async (w: W, column: string) => {
  await w.find(`[data-column="${column}"] [data-slot=data-grid-sort]`).trigger('click')
  await settle()
}
const names = (w: W) => w.findAll('[data-slot=data-grid-row] [data-col="0"]').map((c) => c.text())

describe('DataGrid editing without a change', () => {
  it.each([
    ['text column holding a number', 'name', 5],
    ['text column holding null', 'name', null],
    ['text column holding a boolean', 'name', true],
    ['text column holding a Date', 'name', new Date('2026-01-02T03:04:05Z')],
  ])('keeps the value of a %s', async (_, _key, value) => {
    const w = mnt({ rows: [{ id: 'a', name: value, qty: 1 }] })
    await edit(w, 1, 0)
    await key(editor(w).element, 'Enter')
    expect(editor(w).exists()).toBe(false)
    expect(w.emitted('cell-edit')).toBeUndefined()
    expect(w.emitted('update:rows')).toBeUndefined()
  })
  it('leaves a null select cell with Enter', async () => {
    const w = mnt({ columns: [{ key: 's', label: 'State', type: 'select', editable: true, options: ['x', 'y'] }], rows: [{ id: 'a', s: null }] })
    await edit(w, 1, 0)
    await key(editor(w).element, 'Enter')
    expect(editor(w).exists()).toBe(false)
    expect(w.emitted('cell-edit')).toBeUndefined()
  })
})

describe('DataGrid open editor and changing order or data', () => {
  it('commits to the record that was opened after a sort', async () => {
    const w = mnt({ rows: rows() })
    await edit(w, 1, 1)
    await editor(w).setValue('x')
    await key(editor(w).element, 'Enter')
    expect(editor(w).exists()).toBe(true)
    await sortBy(w, 'name')
    await sortBy(w, 'name')
    await editor(w).setValue('99')
    await key(editor(w).element, 'Enter')
    expect(w.emitted('cell-edit')!.map((e: any) => [e[0].rowKey, e[0].value])).toEqual([['a', 99]])
  })
  it('keeps the draft when new row data arrives', async () => {
    const w = mnt({ rows: rows() })
    await edit(w, 2, 0)
    await editor(w).setValue('Typed')
    await w.setProps({ rows: [{ id: 'c', name: 'New', qty: 0 }, ...rows()] })
    await settle()
    expect((editor(w).element as HTMLInputElement).value).toBe('Typed')
    await key(editor(w).element, 'Enter')
    expect(w.emitted('cell-edit')!.map((e: any) => [e[0].rowKey, e[0].value])).toEqual([['b', 'Typed']])
  })
  it('cancels the edit when the row is gone', async () => {
    const w = mnt({ rows: rows() })
    await edit(w, 2, 0)
    await editor(w).setValue('Typed')
    await w.setProps({ rows: [rows()[0]] })
    await settle()
    expect(editor(w).exists()).toBe(false)
    expect(w.emitted('cell-edit')).toBeUndefined()
  })
  it('cancels the edit when its column is removed', async () => {
    const w = mnt({ rows: rows() })
    await edit(w, 1, 1)
    await w.setProps({ columns: [columns[0]] })
    await settle()
    expect(editor(w).exists()).toBe(false)
  })
  it('re-sorts when a row is pushed into the array', async () => {
    const list = rows()
    const w = mnt({ rows: (await import('vue')).reactive(list), sort: { key: 'name', direction: 'asc' } })
    ;(w.props('rows') as Row[]).push({ id: 'c', name: 'Aaa', qty: 3 })
    await settle()
    expect(names(w)).toEqual(['Aaa', 'Alpha', 'Beta'])
  })
  it('keeps row DOM with its record when a row is removed', async () => {
    const w = mnt({ rows: rows() })
    const second = w.findAll('[data-slot=data-grid-row]')[1]!.element
    await w.setProps({ rows: [rows()[1]] })
    expect(w.find('[data-slot=data-grid-row]').element).toBe(second)
  })
  it('renders duplicate ids without dropping rows', () => {
    const w = mnt({ rows: [{ id: 'a', name: '1' }, { id: 'a', name: '2' }] })
    expect(names(w)).toEqual(['1', '2'])
  })
  it('sorts a select column by the label shown', async () => {
    const column = { key: 's', label: 'State', type: 'select', sortable: true, options: [{ value: 1, label: 'Zulu' }, { value: 2, label: 'Alpha' }] }
    const w = mnt({ columns: [column], rows: [{ id: 'a', s: 1 }, { id: 'b', s: 2 }] })
    await sortBy(w, 's')
    expect(names(w)).toEqual(['Alpha', 'Zulu'])
  })
})

describe('DataGrid keys on controls inside a cell', () => {
  const withButton = { 'cell-name': () => h('button', { type: 'button', class: 'inside' }, 'Open') }
  it('leaves Space and Enter to a button in the cell slot', async () => {
    const w = mnt({ rows: rows(), selectable: true }, { slots: withButton })
    const button = w.find('button.inside').element
    expect((await key(button, ' ')).defaultPrevented).toBe(false)
    expect((await key(button, 'Enter')).defaultPrevented).toBe(false)
    expect(w.emitted('update:selected')).toBeUndefined()
    expect(editor(w).exists()).toBe(false)
  })
  it('still navigates with arrows from a button', async () => {
    const w = mnt({ rows: rows() }, { slots: withButton })
    ;(w.find('button.inside').element as HTMLElement).focus()
    expect((await key(document.activeElement!, 'ArrowDown')).defaultPrevented).toBe(true)
  })
  it('leaves every key to a text field in the cell slot', async () => {
    const w = mnt({ rows: rows() }, { slots: { 'cell-name': () => h('input', { class: 'inside' }) } })
    expect((await key(w.find('input.inside').element, 'ArrowLeft')).defaultPrevented).toBe(false)
  })
})

describe('DataGrid header text, widths and labels', () => {
  it('accepts `header` in place of `label`', () => {
    const w = mnt({ columns: [{ key: 'name', header: 'Title' }], rows: rows() })
    expect(w.find('[role=columnheader]').text()).toBe('Title')
    expect(w.find('[role=separator]').attributes('aria-label')).toBe('Resize Title column')
  })
  it('controls column widths with v-model:column-widths', async () => {
    const w = mnt({ rows: rows(), columnWidths: { name: 300 } })
    const handle = () => w.find('[role=separator]')
    expect(handle().attributes('aria-valuenow')).toBe('300')
    await key(handle().element, 'ArrowRight')
    expect(w.emitted('update:columnWidths')!.at(-1)).toEqual([{ name: 310 }])
    await w.setProps({ columnWidths: { name: 200 } })
    expect(handle().attributes('aria-valuenow')).toBe('200')
  })
  it('keeps resizing without a bound model', async () => {
    const w = mnt({ rows: rows() })
    await key(w.find('[role=separator]').element, 'ArrowRight')
    expect(w.find('[role=separator]').attributes('aria-valuenow')).toBe('170')
  })
  const labels = {
    selectAll: 'Alle', selectRow: 'Zeile {row}', resizeColumn: 'Breite {column}', editCell: '{column} bearbeiten', numberError: 'Zahl eingeben', sortedAscending: 'Sortiert: {column}',
  }
  it('takes its strings from the labels prop', async () => {
    const w = mnt({ rows: rows(), selectable: true, labels })
    expect(w.find('[data-slot=data-grid-select-all]').attributes('aria-label')).toBe('Alle')
    expect(w.find('[data-slot=data-grid-select-row]').attributes('aria-label')).toBe('Zeile 1')
    expect(w.find('[role=separator]').attributes('aria-label')).toBe('Breite Name')
    await edit(w, 1, 2)
    expect(editor(w).attributes('aria-label')).toBe('Quantity bearbeiten')
    await editor(w).setValue('x')
    await key(editor(w).element, 'Enter')
    expect(w.find('[data-slot=data-grid-error]').text()).toBe('Zahl eingeben')
  })
  it('takes its strings from a ConfigProvider', () => {
    const Host = defineComponent({ render: () => h(ConfigProvider, { labels: { 'dataGrid.selectAll': 'Todo' } }, () => h(DataGrid as any, { label: 'x', columns, rows: rows(), selectable: true })) })
    const w = mount(Host, { attachTo: document.body }) as W
    wrappers.push(w)
    expect(w.find('[data-slot=data-grid-select-all]').attributes('aria-label')).toBe('Todo')
  })
})
