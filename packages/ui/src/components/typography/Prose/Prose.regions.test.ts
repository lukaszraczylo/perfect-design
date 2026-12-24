import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import Prose from './Prose.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

const overflow = () => {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(500)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100)
}
const HTML = '<pre>a</pre><pre>b</pre><pre aria-label="Sample output">c</pre><table><tbody><tr><td>d</td></tr></tbody></table><table><caption>Plans</caption><tbody><tr><td>e</td></tr></tbody></table>'
async function render(labels: Record<string, string> = {}) {
  wrapper = mount(ConfigProvider, { props: { labels }, slots: { default: () => h(Prose, { innerHTML: HTML }) }, attachTo: document.body }) as VueWrapper
  await nextTick()
  return [...document.querySelectorAll('pre, table')]
}
const names = (els: Element[]) => els.map((e) => [e.getAttribute('role'), e.getAttribute('aria-label')])

describe('Prose scroll regions', () => {
  it('names every scrolling block, uniquely', async () => {
    overflow()
    expect(names(await render())).toEqual([
      ['region', 'Code block'],
      ['region', 'Code block 2'],
      ['region', 'Sample output'],
      [null, 'Table'],
      [null, null],
    ])
  })

  it('translates the names', async () => {
    overflow()
    const [pre, , , table] = await render({ 'prose.code': 'Code', 'prose.table': 'Tabelle' })
    expect([pre!.getAttribute('aria-label'), table!.getAttribute('aria-label')]).toEqual(['Code', 'Tabelle'])
  })

  it('adds nothing while the blocks fit', async () => {
    for (const el of (await render()).slice(0, 2)) {
      expect(el.hasAttribute('role')).toBe(false)
      expect(el.hasAttribute('aria-label')).toBe(false)
      expect(el.hasAttribute('tabindex')).toBe(false)
    }
  })
})
