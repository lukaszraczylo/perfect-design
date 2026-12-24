import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import Markdown from './Markdown.vue'
import { createStreamingParser, parseMarkdown } from './parse'

const corpus = [
  '# Title\n\nFirst **bold** paragraph.\n\n- one\n\n- two\n\n  inside two\n\n3. three\n4. four\n\n> quote\n\n> another\n\nSetext\n===\n\n| a | b |\n|---|---|\n| 1 |\n\n```js\nconst a = 1\n\nconst b = 2\n```\n\n    indented\n\n    more\n\ntail *open',
  '- a\n\n  ```\n  fenced\n\n  ```\n\n```\ntop\n\n- not a list\n```\n\n1. x\n\n2. y\n\n~~~\nopen\n\ntext',
  'a\r\n\r\nb\r\n\r\n- c\r\n\r\nd\r\n',
  'see [ref]\n\npara\n\n[ref]: https://a.example\n\nmore [ref]',
  '## A\n\n| x |\n|---|\n| 1 |\n\n## A\n\n| x |\n|---|\n| 2 |\n\n```\nx\n```\n\n```\ny\n```',
]

let w: VueWrapper | undefined
afterEach(() => w?.unmount())

describe('Markdown streaming', () => {
  it.each(corpus)('parses the same as a whole parse at every length (%#)', (source) => {
    const parse = createStreamingParser()
    for (let n = 0; n <= source.length; n++) {
      const part = source.slice(0, n)
      expect(parse(part, { streaming: true }), JSON.stringify(part)).toEqual(parseMarkdown(part, { streaming: true }))
    }
  })

  it('keeps the objects of finished blocks', () => {
    const parse = createStreamingParser()
    const first = parse('one\n\ntwo\n', { streaming: true })
    expect(parse('one\n\ntwo\n\nthree', { streaming: true }).children[0]).toBe(first.children[0])
  })

  it.each(corpus)('renders the same as a fresh mount after appending (%#)', async (source) => {
    w = mount(Markdown, { props: { source: '', streaming: true } })
    for (let n = 7; n < source.length + 7; n += 7) await w.setProps({ source: source.slice(0, n) })
    const fresh = mount(Markdown, { props: { source, streaming: true } })
    expect(w.element.isEqualNode(fresh.element), w.html()).toBe(true)
    fresh.unmount()
  })

  it('leaves the DOM of a finished block alone and starts over for a new document', async () => {
    w = mount(Markdown, { props: { source: 'one\n\ntwo\n\n', streaming: true } })
    const first = w.find('p').element
    await w.setProps({ source: 'one\n\ntwo\n\nthree' })
    expect(w.find('p').element).toBe(first)
    await w.setProps({ source: 'other' })
    expect(w.text()).toBe('other')
  })
})

describe('Markdown images and labels', () => {
  const source = '![chart](https://a.example/p.png?d=1 "Title") and [![badge](https://a.example/b.png)](https://b.example)'
  const render = (props: Record<string, unknown>) => (w = mount(Markdown, { props: { source, ...props } as never }))

  it('loads images by default', () => expect(render({}).findAll('img')).toHaveLength(2))

  it('images="link" requests nothing and links to the image', () => {
    render({ images: 'link' })
    expect(w!.find('img').exists()).toBe(false)
    expect(w!.findAll('a').map((a) => [a.text(), a.attributes('href')])).toEqual([
      ['chart', 'https://a.example/p.png?d=1'],
      ['badge', 'https://b.example'],
    ])
    expect(w!.find('a a').exists()).toBe(false)
  })

  it('images="none" keeps only the alt text', () => {
    render({ images: 'none' })
    expect([w!.find('img').exists(), w!.findAll('a').length]).toEqual([false, 1])
    expect(w!.text()).toBe('chart and badge')
  })

  it('replaces built-in text', () => {
    w = mount(Markdown, { props: { source: '- [ ]\n\n```\nx\n```\n\n```json\n1\n```', labels: { task: 'Aufgabe', copyCode: 'Kopieren' } } })
    expect(w.find('input').attributes('aria-label')).toBe('Aufgabe')
    expect(w.findAll('[aria-label="Kopieren"]')).toHaveLength(2)
  })
})
