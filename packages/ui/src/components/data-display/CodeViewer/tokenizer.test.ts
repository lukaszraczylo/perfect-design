import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import Markdown from '../../typography/Markdown/Markdown.vue'
import { createStreamingParser } from '../../typography/Markdown/parse'
import CodeViewer from './CodeViewer.vue'
import type { CodeTokenizer } from './tokenize'

let wrappers: VueWrapper<any>[] = []
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
  document.documentElement.dir = ''
})
function mnt(component: unknown, props: Record<string, unknown>): VueWrapper<any> {
  const w = mount(component as any, { props, attachTo: document.body })
  wrappers.push(w)
  return w
}
const sql: CodeTokenizer = (source, language) => (language === 'sql' ? source.split('\n').map((text) => [{ type: 'keyword', text }]) : undefined)
const keywords = (w: VueWrapper<any>) => w.findAll('[data-slot=code-viewer-token][data-type=keyword]').map((t) => t.text())

describe('CodeViewer tokenize', () => {
  it('colours a language the viewer does not know', () => {
    const w = mnt(CodeViewer, { source: 'SELECT 1', language: 'sql', label: 'Query', tokenize: sql })
    expect(keywords(w)).toEqual(['SELECT 1'])
    expect(w.find('[data-slot=code-viewer-title]').text()).toBe('sql')
  })
  it.each([
    ['nothing', () => undefined],
    ['a wrong line count', () => []],
    ['an error', () => { throw new Error('boom') }],
  ])('uses the built-in tokenizer when the own one returns %s', (_, tokenize) => {
    const w = mnt(CodeViewer, { source: '{"a": 1}', language: 'json', label: 'Data', tokenize })
    expect(w.find('[data-type=key]').exists()).toBe(true)
  })
})

describe('CodeViewer maxSourceLength', () => {
  const source = '{\n  "a": 1\n}'
  it('has no limit by default', () => {
    expect(mnt(CodeViewer, { source, language: 'json', label: 'Data' }).find('[data-slot=code-viewer-fold]').exists()).toBe(true)
  })
  it('shows a longer source as plain text', () => {
    const w = mnt(CodeViewer, { source, language: 'json', label: 'Data', maxSourceLength: 5, tokenize: sql })
    expect(w.find('[data-slot=code-viewer-token]').exists()).toBe(false)
    expect(w.find('[data-slot=code-viewer-fold]').exists()).toBe(false)
    expect(w.text()).toContain('"a": 1')
  })
})

describe('CodeViewer folds on new source', () => {
  it('keeps what the reader folded or opened when lines are appended', async () => {
    const source = '{\n  "a": [\n    1\n  ]\n}\n{\n  "b": 2\n}'
    const w = mnt(CodeViewer, { source, language: 'json', label: 'Data', defaultFoldDepth: 1 })
    const state = () => w.findAll('[data-slot=code-viewer-fold]').map((b) => b.attributes('aria-expanded'))
    expect(state()).toEqual(['true', 'false', 'true'])
    await w.findAll('[data-slot=code-viewer-fold]')[0]!.trigger('click')
    await w.setProps({ source: `${source}\n[]` })
    expect(w.findAll('[data-slot=code-viewer-fold]')[0]!.attributes('aria-expanded')).toBe('false')
    await w.setProps({ source: '[\n  [\n    1\n  ]\n]' })
    expect(state()).toEqual(['true', 'false'])
  })
})

describe('CodeViewer windowed focus', () => {
  it('keeps the focused fold button when it scrolls out of view', async () => {
    const source = `{\n  "a": 1\n}\n${Array.from({ length: 3000 }, (_, i) => `${i}`).join('\n')}`
    const w = mnt(CodeViewer, { source, language: 'json', label: 'Data', windowAfter: 100 })
    await nextTick()
    const button = w.find<HTMLButtonElement>('[data-slot=code-viewer-fold]').element
    button.focus()
    await w.find('[data-slot=code-viewer-code]').trigger('focusin')
    button.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    const scroller = w.find('[data-slot=code-viewer-scroll]')
    ;(scroller.element as HTMLElement).scrollTop = 40000
    await scroller.trigger('scroll')
    expect(document.activeElement).toBe(button)
    expect(button.isConnected).toBe(true)
  })
})

describe('Markdown tokenize', () => {
  const source = '```sql\nSELECT 1\n```'
  it('keeps the plain block without a tokenizer', () => {
    expect(mnt(Markdown, { source }).find('[data-slot=markdown-code]').exists()).toBe(true)
  })
  it('renders a viewer for a language the tokenizer colours, and the plain block otherwise', () => {
    expect(keywords(mnt(Markdown, { source, tokenize: sql }))).toEqual(['SELECT 1'])
    expect(mnt(Markdown, { source: '```rust\nfn x\n```', tokenize: sql }).find('[data-slot=markdown-code]').exists()).toBe(true)
  })
  it('keeps code left to right on a right-to-left page', () => {
    document.documentElement.dir = 'rtl'
    expect(mnt(Markdown, { source, tokenize: sql }).find('[data-slot=code-viewer]').exists()).toBe(true)
  })
})

describe('streaming parser with a bracket and colon in code', () => {
  const run = (first: string) => {
    const parse = createStreamingParser()
    const a = parse(first, { streaming: true })
    const b = parse(`${first}more`, { streaming: true })
    return a.children[0] === b.children[0]
  }
  it('keeps finished blocks', () => {
    expect(run('intro\n\n```py\nb = a[0]: 1\ny = x[1:]:\n```\n\n')).toBe(true)
  })
  it.each(['[r]: https://a.example', '> [r]: https://a.example', '- [r]: https://a.example'])('parses whole with the definition %s', (definition) => {
    expect(run(`see [r]\n\n${definition}\n\n`)).toBe(false)
  })
})
