import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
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
  { key: 'other', label: 'Other', editable: true },
]
function mnt(props: Record<string, unknown>): W {
  const w = mount(DataGrid as any, {
    props: { label: 'Sample items', columns, ...props, 'onUpdate:rows': (rows: Row[]) => w.setProps({ rows }) },
    attachTo: document.body,
  }) as W
  wrappers.push(w)
  return w
}
const editor = (w: W) => w.find('[data-slot=data-grid-editor]')
async function open(w: W, row: number) {
  await w.find(`[data-row="${row}"][data-col="0"]`).trigger('dblclick')
  await settle()
  expect(editor(w).exists()).toBe(true)
}

type Ids = 'unique' | 'repeated' | 'missing'
/** `uid` identifies the record for the test only; the grid never reads it. */
const make = (ids: Ids): Row[] =>
  ['p', 'q', 'r'].map((uid, i) => ({ ...(ids === 'missing' ? {} : { id: ids === 'repeated' ? 1 : i + 1 }), uid, name: ['Beta', 'Gamma', 'Alpha'][i], other: '' }))

type Change = 'nothing' | 'sorted' | 'filtered' | 'replaced' | 'filtered and replaced' | 'removed'
const changes: Change[] = ['nothing', 'sorted', 'filtered', 'replaced', 'filtered and replaced', 'removed']
async function apply(w: W, list: Row[], change: Change) {
  if (change === 'sorted') await w.setProps({ sort: { key: 'name', direction: 'asc' } })
  if (change === 'filtered') await w.setProps({ rows: [list[1], list[2]] })
  if (change === 'replaced') await w.setProps({ rows: list.map((r) => ({ ...r })).reverse() })
  if (change === 'filtered and replaced') await w.setProps({ rows: [{ ...list[1] }, { ...list[2] }] })
  if (change === 'removed') await w.setProps({ rows: [list[0], list[2]] })
  await settle()
}
/** Whether the edit of record `q` must reach it; otherwise it must be dropped. */
function applies(ids: Ids, change: Change) {
  if (change === 'removed') return false
  if (change === 'replaced' || change === 'filtered and replaced') return ids === 'unique'
  return true
}

async function commit(w: W, how: 'Enter' | 'Tab' | 'blur') {
  if (!editor(w).exists()) return
  if (how === 'blur') await editor(w).trigger('blur')
  else await editor(w).trigger('keydown', { key: how })
  await settle()
}

describe.each(['unique', 'repeated', 'missing'] as const)('DataGrid edit with %s row ids', (ids) => {
  describe.each(changes)('rows %s while the editor is open', (change) => {
    it.each(['Enter', 'Tab', 'blur'] as const)('lands on the opened row or is dropped (%s)', async (how) => {
      const list = make(ids)
      const w = mnt({ rows: list })
      await open(w, 2)
      await editor(w).setValue('CHANGED')
      await apply(w, list, change)
      await commit(w, how)
      const edits = (w.emitted('cell-edit') ?? []) as any[]
      expect(edits.map((e) => e[0].row.uid)).toEqual(applies(ids, change) ? ['q'] : [])
      const data = w.props('rows') as Row[]
      expect(data.filter((r) => r.name === 'CHANGED').map((r) => r.uid)).toEqual(applies(ids, change) ? ['q'] : [])
      expect(editor(w).exists()).toBe(false)
    })
  })
})

describe('DataGrid edit and row identity', () => {
  it.each(['repeated', 'missing'] as const)('edits the second row, twice, with %s ids', async (ids) => {
    const w = mnt({ rows: make(ids) })
    for (const value of ['one', 'two']) {
      await open(w, 2)
      await editor(w).setValue(value)
      await commit(w, 'Enter')
    }
    expect((w.props('rows') as Row[]).map((r) => r.name)).toEqual(['Beta', 'two', 'Alpha'])
  })

  it('does not follow a rowKey made from the index onto another row', async () => {
    const list = make('missing')
    const w = mnt({ rows: list, rowKey: (_: Row, index: number) => index })
    await open(w, 2)
    await editor(w).setValue('CHANGED')
    await apply(w, list, 'replaced')
    await commit(w, 'Enter')
    expect(w.emitted('cell-edit')).toBeUndefined()
  })

  it('keeps the place of a row object listed twice', async () => {
    const same = { id: 1, uid: 's', name: 'Same', other: '' }
    const w = mnt({ rows: [same, same] })
    await open(w, 2)
    await editor(w).setValue('CHANGED')
    await commit(w, 'Enter')
    expect((w.props('rows') as Row[]).map((r) => r.name)).toEqual(['Same', 'CHANGED'])
  })

  it('copies the focused row when ids repeat', async () => {
    const w = mnt({ rows: make('repeated') })
    ;(w.find('[data-row="2"][data-col="0"]').element as HTMLElement).focus()
    await w.find('[data-row="2"][data-col="0"]').trigger('keydown', { key: 'c', ctrlKey: true })
    await settle()
    expect((w.emitted('copy') as any[])[0][0].text).toBe('Gamma')
  })
})
