import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import JsonViewer from './JsonViewer.vue'
import { valueText } from './valueText'

let w: VueWrapper | undefined
afterEach(() => {
  w?.unmount()
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})
const make = (props: Record<string, unknown>) => (w = mount(JsonViewer, { props: props as never, attachTo: document.body }))
const clipboard = (writeText: (t: string) => Promise<void>) => vi.stubGlobal('navigator', { clipboard: { writeText } })
const status = () => document.querySelector('[role=status]')?.textContent
const rows = () => w!.findAll('[data-slot="json-viewer-row"]')

describe('JsonViewer copy', () => {
  it('announces a copy in one status region outside the tree and removes it on unmount', async () => {
    clipboard(vi.fn(async () => {}))
    make({ value: { a: 1 } })
    await w!.find('[data-slot="json-viewer-copy"]').trigger('click')
    await flushPromises()
    expect(status()).toBe('Path copied')
    expect(document.querySelectorAll('[role=status]')).toHaveLength(1)
    expect(w!.element.querySelector('[role=status]')).toBeNull()
    w!.unmount()
    w = undefined
    expect(document.querySelector('[role=status]')).toBeNull()
  })

  it('announces a failure', async () => {
    clipboard(vi.fn(async () => Promise.reject(new Error('no'))))
    make({ value: { a: 1 } })
    await w!.find('[data-slot="json-viewer-copy"]').trigger('click')
    await flushPromises()
    expect(status()).toBe('Copy failed')
  })

  it('copies the value with copyValue, by button and by the v key', async () => {
    const write = vi.fn(async () => {})
    clipboard(write)
    make({ value: { a: { b: 'x' } }, copyValue: true })
    await w!.find('[data-row-key="$.a"] [data-slot="json-viewer-copy-value"]').trigger('click')
    await w!.find('[data-row-key="$.a"]').trigger('keydown', { key: 'v' })
    await flushPromises()
    expect(write.mock.calls).toEqual([['{\n  "b": "x"\n}'], ['{\n  "b": "x"\n}']])
    expect(status()).toBe('Value copied')
    expect(w!.emitted('copy')![0]).toEqual([{ path: '$.a', ok: true, kind: 'value' }])
  })

  it('has no copy-value button by default', () => {
    make({ value: { a: 1 } })
    expect(w!.find('[data-slot="json-viewer-copy-value"]').exists()).toBe(false)
  })

  it('writes cycles, big integers, maps and shared references', () => {
    const shared = { n: 2n }
    const a: Record<string, unknown> = { m: new Map([['k', new Set([1])]]), x: shared, y: shared }
    a.self = a
    expect(JSON.parse(valueText(a))).toEqual({ m: { k: [1] }, x: { n: '2' }, y: { n: '2' }, self: '[Circular]' })
    expect([valueText('s'), valueText(undefined), valueText(3n)]).toEqual(['s', 'undefined', '3'])
  })
})

describe('JsonViewer windowing', () => {
  const value = Array.from({ length: 3000 }, (_, i) => i)

  it('keeps the rows in view and the focused row above 500 rows', async () => {
    make({ value, maxItems: Infinity })
    expect(rows().length).toBeLessThan(100)
    expect(w!.classes()).toEqual(expect.arrayContaining(['max-h-screen', 'overflow-auto']))
    await rows()[0]!.trigger('keydown', { key: 'End' })
    await nextTick()
    await nextTick()
    expect((document.activeElement as HTMLElement).dataset.rowKey).toBe('$[2999]')
    w!.element.scrollTop = 24 * 1000
    await w!.trigger('scroll')
    expect(rows().some((r) => r.attributes('data-row-key') === '$[2999]')).toBe(true)
    expect(rows().some((r) => r.attributes('data-row-key') === '$[1000]')).toBe(true)
    expect(rows().filter((r) => r.attributes('tabindex') === '0')).toHaveLength(1)
  })

  it('renders every row when windowAfter is raised', () => {
    make({ value, maxItems: Infinity, windowAfter: Infinity })
    expect(rows()).toHaveLength(3001)
  })

  it('translates the built-in text', () => {
    make({ value: [1, 2, 3], maxItems: 1, labels: { more: '{count} weitere', copyPath: 'Pfad {path} kopieren' } })
    expect(w!.find('[data-slot="json-viewer-more"]').text()).toBe('1 weitere')
    expect(w!.find('[aria-label="Pfad $ kopieren"]').exists()).toBe(true)
  })
})
