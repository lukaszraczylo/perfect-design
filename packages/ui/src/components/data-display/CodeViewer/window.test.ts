import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import CodeViewer from './CodeViewer.vue'

let w: VueWrapper | undefined
afterEach(() => w?.unmount())
const source = Array.from({ length: 5000 }, (_, i) => `line ${i}`).join('\n')
const lines = () => w!.findAll('[data-slot="code-viewer-line"]')

describe('CodeViewer windowing', () => {
  it('keeps only the rows in view above windowAfter lines, and scrolls to the rest', async () => {
    w = mount(CodeViewer, { props: { source, label: 'Sample', windowAfter: 2000 } })
    expect(lines().length).toBeLessThan(100)
    expect(lines()[0]!.text()).toContain('line 0')
    const scroller = w.find('[data-slot="code-viewer-scroll"]')
    expect(scroller.classes()).toContain('max-h-screen')
    scroller.element.scrollTop = 24 * 3000
    await scroller.trigger('scroll')
    await nextTick()
    expect(lines().some((l) => l.attributes('data-line') === '3001')).toBe(true)
    expect(lines()[0]!.attributes('style')).toContain('margin-top')
  })

  it('renders every row by default and up to the threshold', () => {
    w = mount(CodeViewer, { props: { source: 'a\nb', label: 'Sample', windowAfter: 2 } })
    expect([lines().length, lines()[0]!.attributes('style')]).toEqual([2, undefined])
    w.unmount()
    w = mount(CodeViewer, { props: { source, label: 'Sample' } })
    expect(lines()).toHaveLength(5000)
  })

  it('translates fold names with plural forms', () => {
    w = mount(CodeViewer, { props: { source: '{\n"a": 1\n}', language: 'json', label: 'Sample', defaultFoldDepth: 0, labels: { unfoldOne: '{count} Zeile, {from} bis {to}', copy: 'Kopieren' } } })
    expect(w.find('[data-slot="code-viewer-placeholder"]').attributes('aria-label')).toBe('1 Zeile, 1 bis 2')
    expect(w.find('[aria-label="Kopieren"]').exists()).toBe(true)
  })
})
