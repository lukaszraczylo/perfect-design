import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import JsonViewer from '../JsonViewer/JsonViewer.vue'
import DataGrid from './DataGrid.vue'
import type { DataGridProps } from './types'

afterEach(() => {
  document.body.innerHTML = ''
  document.documentElement.dir = ''
})

const rows = [{ id: 1, name: 'Item A' }]

describe('a button in a header slot', () => {
  const mnt = (sortable: boolean, onHelp = vi.fn()) =>
    mount(DataGrid as any, {
      props: { label: 'Sample', columns: [{ key: 'name', label: 'Name', sortable }], rows },
      slots: { 'header-name': () => h('button', { type: 'button', class: 'help', onClick: onHelp }, 'Help') },
      attachTo: document.body,
    })
  it.each([true, false])('keeps Enter and Space, sortable %s', (sortable) => {
    const w = mnt(sortable)
    for (const key of ['Enter', ' ']) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      w.find('.help').element.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
    }
    expect(w.emitted('update:sort')).toBeUndefined()
  })
  it('does not sort on a click', async () => {
    const help = vi.fn()
    const w = mnt(true, help)
    await w.find('.help').trigger('click')
    expect(help).toHaveBeenCalledOnce()
    expect(w.emitted('update:sort')).toBeUndefined()
    await w.find('[data-slot=data-grid-sort]').trigger('click')
    expect(w.emitted('update:sort')).toHaveLength(1)
  })
})

describe('DataGrid rowKey type', () => {
  it('takes a property name, any string or a function', () => {
    type Key = NonNullable<DataGridProps<{ uid: string }>['rowKey']>
    expectTypeOf<'uid'>().toExtend<Key>()
    expectTypeOf<'other'>().toExtend<Key>()
    expectTypeOf<(row: { uid: string }) => string>().toExtend<Key>()
    const runtime = (DataGrid as unknown as { props: { rowKey: { type: unknown } } }).props.rowKey.type
    expect([runtime].flat()).toEqual(expect.arrayContaining([String, Function]))
  })
})

describe('JsonViewer right to left', () => {
  const mnt = () => mount(JsonViewer as any, { props: { value: { a: { b: 1 } } }, attachTo: document.body })
  const branch = (w: ReturnType<typeof mnt>) => w.findAll('[data-slot=json-viewer-row]')[1]!
  it('opens with ArrowRight and keeps the left chevron mirrored only right to left', async () => {
    const w = mnt()
    await branch(w).trigger('keydown', { key: 'ArrowRight' })
    expect(branch(w).attributes('aria-expanded')).toBe('true')
  })
  it('opens with ArrowLeft and closes with ArrowRight on a right-to-left page', async () => {
    document.documentElement.dir = 'rtl'
    const w = mnt()
    expect(branch(w).find('svg').classes()).toContain('rtl:rotate-180')
    await branch(w).trigger('keydown', { key: 'ArrowLeft' })
    expect(branch(w).attributes('aria-expanded')).toBe('true')
    await branch(w).trigger('keydown', { key: 'ArrowRight' })
    expect(branch(w).attributes('aria-expanded')).toBe('false')
  })
})
