import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { configureStrictMode } from '../../../lib/contract'
import DataTable from './DataTable.vue'

type W = VueWrapper<any>
let wrappers: W[] = []
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  configureStrictMode('off')
  vi.restoreAllMocks()
})
const columns = [{ key: 'name', header: 'Name', rowHeader: true, sortable: true }, { key: 'qty', header: 'Quantity', sortable: true }]
const rows = [{ id: 'a', name: 'Alpha', qty: 1 }, { id: 'b', name: 'Beta', qty: 2 }]
const detail = { expanded: ({ row }: { row: { name: string } }) => `Notes for ${row.name}` }
function mnt(props: Record<string, unknown> = {}, slots: Record<string, unknown> = detail): W {
  const w = mount(DataTable as any, { props: { label: 'Sample', columns, rows, ...props }, slots, attachTo: document.body }) as W
  wrappers.push(w)
  return w
}
const toggles = (w: W) => w.findAll('[data-slot=data-table-expand]')
const details = (w: W) => w.findAll('[data-slot=data-table-detail]')
const headers = (w: W) => w.findAll('thead th').map((t) => t.text())

describe('DataTable row expansion', () => {
  it('adds no column without the expanded slot', () => {
    const w = mnt({}, {})
    expect(toggles(w)).toHaveLength(0)
    expect(headers(w)).toEqual(['Name', 'Quantity'])
  })
  it('opens a detail row under its row and reports the ids', async () => {
    const w = mnt()
    const button = toggles(w)[1]!
    expect(headers(w)).toEqual(['Details', 'Name', 'Quantity'])
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(button.attributes('aria-label')).toBe('Details for Beta')
    await button.trigger('click')
    expect(w.emitted('update:expanded')).toEqual([[['b']]])
    expect(button.attributes('aria-expanded')).toBe('true')
    const row = details(w)[0]!
    expect(row.text()).toBe('Notes for Beta')
    expect(row.find('td').attributes('colspan')).toBe('3')
    expect(button.attributes('aria-controls')).toBe(row.attributes('id'))
    expect((row.element.previousElementSibling as HTMLElement).textContent).toContain('Beta')
    await button.trigger('click')
    expect(details(w)).toHaveLength(0)
  })
  it('follows a bound model and does not fire row-click', async () => {
    const w = mnt({ expanded: ['a'], rowClickable: true })
    expect(details(w)).toHaveLength(1)
    await toggles(w)[1]!.trigger('click')
    expect(w.emitted('row-click')).toBeUndefined()
    await w.setProps({ expanded: [] })
    expect(details(w)).toHaveLength(0)
  })
  it('spans the skeleton and the label is translatable', async () => {
    const w = mnt({ labels: { rowDetails: 'Mehr zu {row}', detailsColumn: 'Mehr' } })
    expect(toggles(w)[0]!.attributes('aria-label')).toBe('Mehr zu Alpha')
    expect(headers(w)[0]).toBe('Mehr')
    await w.setProps({ loading: true })
    expect(w.find('[data-slot=data-table-skeleton-row]').findAll('td')).toHaveLength(3)
  })
  it('requires unique row ids', async () => {
    configureStrictMode('throw')
    const errors: string[] = []
    const Host = defineComponent({
      errorCaptured: (e) => {
        errors.push(String(e))
        return false
      },
      render: () => h(DataTable as any, { label: 'x', columns, rows: [{ name: 'no id' }] }, detail),
    })
    wrappers.push(mount(Host) as W)
    await new Promise((r) => setTimeout(r, 0))
    expect(errors.join()).toContain('id')
  })
})

describe('DataTable hidden columns', () => {
  it('leaves out header and cells and keeps naming rows', async () => {
    const w = mnt({ hidden: ['name'], selectable: true }, {})
    expect(headers(w)).toEqual(['', 'Quantity'])
    expect(w.find('[data-slot=data-table-row]').findAll('td,th')).toHaveLength(2)
    expect(w.find('[data-slot=data-table-select-row]').attributes('aria-label')).toBe('Select Alpha')
    await w.setProps({ hidden: [] })
    expect(headers(w)).toEqual(['', 'Name', 'Quantity'])
  })
  it('spans the empty row over the visible columns', () => {
    const w = mnt({ rows: [], hidden: ['qty'] }, {})
    expect(w.find('[data-slot=table-empty-cell]').attributes('colspan')).toBe('1')
  })
})
