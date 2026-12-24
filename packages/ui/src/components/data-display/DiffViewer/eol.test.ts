import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import DiffViewer from './DiffViewer.vue'
import { buildModel } from './diff'

afterEach(() => {
  document.documentElement.dir = ''
})

const mnt = (props: Record<string, unknown>) => mount(DiffViewer as any, { props: { label: 'Sample', ...props } })
const eols = (w: ReturnType<typeof mnt>) => w.findAll('[data-slot=diff-viewer-eol]').map((e) => e.text())

describe('line endings', () => {
  const oldText = 'a\r\nb\r\n'
  const newText = 'a\nb'
  it('reports no differences by default', () => {
    const w = mnt({ oldText, newText })
    expect(w.text()).toContain('No differences.')
    expect(eols(w)).toEqual([])
  })
  it.each(['unified', 'split', 'inline'])('shows and counts them in the %s view', (variant) => {
    const w = mnt({ oldText, newText, variant, showLineEndings: true, splitMinWidth: 0 })
    expect(w.text()).not.toContain('No differences.')
    expect(eols(w)).toEqual(expect.arrayContaining(['LF', 'no newline']))
  })
  it('keeps the text without the ending, and treats equal texts as equal', () => {
    const model = buildModel(oldText, newText, { lineEndings: true })
    expect(model.hunks[0]!.lines.map((l) => [l.type, l.text, l.eol])).toEqual([
      ['del', 'a', '\r\n'],
      ['del', 'b', '\r\n'],
      ['add', 'a', '\n'],
      ['add', 'b', ''],
    ])
    expect(buildModel('a\n\nb', 'a\n\nb', { lineEndings: true }).hunks).toEqual([])
  })
  it('keeps the code direction on a right-to-left page', () => {
    document.documentElement.dir = 'rtl'
    expect(mnt({ oldText: 'a', newText: 'b' }).find('[data-slot=diff-viewer-code]').attributes('dir')).toBe('auto')
  })
})
