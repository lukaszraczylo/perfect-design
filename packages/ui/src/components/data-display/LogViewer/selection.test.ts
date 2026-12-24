import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import LogViewer from './LogViewer.vue'
import { buildRecords } from './logs'

let w: VueWrapper | undefined
afterEach(() => w?.unmount())
const make = (props: Record<string, unknown>) => (w = mount(LogViewer, { props: { label: 'Sample log', ...props } as never }))
const selected = () => w!.findAll('[data-selected] [data-slot="log-viewer-message"]').map((e) => e.text())

describe('LogViewer selection', () => {
  it('stays on the same line when maxLines drops older lines', async () => {
    make({ lines: ['l1', 'l2', 'l3'], maxLines: 3 })
    await w!.findAll('[data-slot="log-viewer-select"]')[1]!.trigger('click')
    await w!.setProps({ lines: ['l1', 'l2', 'l3', 'l4'] })
    expect(selected()).toEqual(['l2'])
  })

  it('follows LogLine.id when the caller trims the array', async () => {
    const line = (n: number) => ({ id: `id-${n}`, message: `m${n}` })
    make({ lines: [line(1), line(2), line(3)] })
    await w!.findAll('[data-slot="log-viewer-select"]')[1]!.trigger('click')
    expect(w!.emitted('update:selected')).toEqual([[['id-2']]])
    await w!.setProps({ lines: [line(2), line(3), line(4)] })
    expect(selected()).toEqual(['m2'])
  })

  it('is controlled by v-model:selected', async () => {
    make({ lines: ['a', 'b'], selected: [1] })
    expect(selected()).toEqual(['b'])
    await w!.setProps({ selected: [0] })
    expect(selected()).toEqual(['a'])
  })
})

describe('leading level words', () => {
  const read = (line: string) => buildRecords([line]).records[0]!
  it.each(['Error handling initialised', 'error-free run', 'panic.go:12 reached', 'Information follows'])('leaves %j alone', (line) => {
    expect([read(line).level, read(line).text]).toEqual([undefined, line])
  })
  it.each([
    ['ERROR db down', 'error', 'db down'],
    ['error: db down', 'error', 'db down'],
    ['[warn] slow', 'warn', 'slow'],
    ['[Info]: ready', 'info', 'ready'],
    ['WARN', 'warn', ''],
  ])('reads %j', (line, level, text) => {
    expect([read(line).level, read(line).text]).toEqual([level, text])
  })

  it('keeps the text after the last carriage return', () => {
    expect(read('a 10%\ra 100%\r').text).toBe('a 100%')
    expect(read('one\r\ntwo').text).toBe('one\ntwo')
  })

  it('finds a line by its level', async () => {
    make({ lines: ['ERROR db down', 'INFO ready'], query: 'error' })
    await nextTick()
    expect(w!.findAll('[data-slot="log-viewer-line"]')).toHaveLength(1)
  })

  it('gives a multi-line entry a growing row', () => {
    make({ lines: ['boom\n  at a()\n  at b()'] })
    const style = w!.find('[data-slot="log-viewer-line"]').attributes('style')
    expect(style).toContain('min-height')
  })
})
