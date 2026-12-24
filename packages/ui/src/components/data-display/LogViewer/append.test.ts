import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick, reactive } from 'vue'
import { LogViewer } from './index'
import { buildRecords, createRecordCache, type LogLine } from './logs'

let wrappers: VueWrapper<any>[] = []
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
  document.documentElement.dir = ''
})

describe('record cache', () => {
  it('reuses the records of unchanged lines and rebuilds a changed one', () => {
    const cache = createRecordCache()
    const lines: (string | LogLine)[] = ['INFO first', { message: 'second', level: 'warn' }]
    const before = buildRecords(lines, undefined, {}, cache).records
    const after = buildRecords([...lines, 'third'], undefined, {}, cache).records
    expect(after[0]).toBe(before[0])
    expect(after[1]).toBe(before[1])
    ;(lines[1] as LogLine).message = 'changed'
    expect(buildRecords(lines, undefined, {}, cache).records[1]!.text).toBe('changed')
  })
  it('gives trimmed lines their new position, and repeated strings their own', () => {
    const cache = createRecordCache()
    buildRecords(['a', 'b', 'a'], undefined, {}, cache)
    const { records } = buildRecords(['b', 'a'], undefined, {}, cache)
    expect(records.map((r) => [r.text, r.index])).toEqual([['b', 0], ['a', 1]])
  })
  it('formats times again when the zone changes', () => {
    const cache = createRecordCache()
    const lines = [{ message: 'm', time: 0 }]
    const utc = buildRecords(lines, undefined, { locale: 'en-GB', timeZone: 'UTC' }, cache).records[0]!.time
    expect(buildRecords(lines, undefined, { locale: 'en-GB', timeZone: 'Asia/Tokyo' }, cache).records[0]!.time).not.toBe(utc)
  })
  it('shows a line that the app changed in place', async () => {
    const lines = reactive([{ message: 'progress 1' }])
    const w = mount(LogViewer as any, { props: { label: 'Sample log', lines, height: 200 } })
    wrappers.push(w)
    lines[0]!.message = 'progress 2'
    await nextTick()
    expect(w.text()).toContain('progress 2')
  })
})

describe('new lines while paused', () => {
  const run = async (make: (i: number) => string | LogLine) => {
    const first = Array.from({ length: 50 }, (_, i) => make(i))
    const w = mount(LogViewer as any, { props: { label: 'Sample log', lines: first, follow: true, height: 100 }, attachTo: document.body })
    wrappers.push(w)
    await nextTick()
    await (w.vm as any).next?.()
    await w.setProps({ query: 'line' })
    await nextTick()
    await nextTick()
    // A trimmed rolling array: the length stays the same.
    await w.setProps({ lines: [...first.slice(3), make(50), make(51), make(52)] })
    return w
  }
  it.each([
    ['ids', (i: number) => ({ id: i, message: `line ${i}` })],
    ['plain strings', (i: number) => `line ${i}`],
  ])('counts them in a rolling log with %s', async (_, make) => {
    const w = await run(make)
    expect(w.text()).toContain('(3 new)')
  })
})

describe('LogViewer right to left', () => {
  it('keeps log text left to right markup untouched on a right-to-left page', () => {
    document.documentElement.dir = 'rtl'
    const w = mount(LogViewer as any, { props: { label: 'Sample log', lines: ['INFO ready'], height: 100 } })
    wrappers.push(w)
    expect(w.text()).toContain('ready')
  })
})
