import { describe, expect, it } from 'vitest'
import { parseMarkdown } from './parse'
import type { TableNode } from './parse/ast'

const cells = (source: string) =>
  parseMarkdown(source)
    .children.filter((b): b is TableNode => b.type === 'table')
    .reduce((n, t) => n + t.rows.reduce((m, r) => m + r.length, 0), 0)

describe('Markdown parser cost limits', () => {
  it('trims a long run of closing parentheses in linear time', () => {
    const source = `http://a${')'.repeat(100_000)}`
    const start = performance.now()
    const root = parseMarkdown(source)
    expect(performance.now() - start).toBeLessThan(2000)
    expect(JSON.stringify(root)).toContain('"url":"http://a"')
  })

  it('keeps balanced parentheses in a bare URL', () => {
    expect(JSON.stringify(parseMarkdown('http://a.example/x_(y)))'))).toContain('"url":"http://a.example/x_(y)"')
  })

  it('caps the cells that padding adds across the document and keeps the rest as text', () => {
    const table = `${'|a'.repeat(1000)}|\n${'|-'.repeat(1000)}|\n${'x\n'.repeat(1000)}`
    const source = `${table}\n${table}`
    expect(cells(source)).toBeLessThanOrEqual(11_000)
    expect(parseMarkdown(source).children.map((b) => b.type)).toEqual(['table', 'paragraph', 'table', 'paragraph'])
  })

  it('does not count cells that the source spells out', () => {
    const source = `|a|b|\n|-|-|\n${'|1|2|\n'.repeat(8000)}`
    expect(cells(source)).toBe(16_000)
  })

  it('takes the cap from maxPaddedCells', () => {
    expect(parseMarkdown('|a|b|c|\n|-|-|-|\n1\n2\n3', { maxPaddedCells: 4 }).children.map((b) => b.type)).toEqual(['table', 'paragraph'])
  })
})
