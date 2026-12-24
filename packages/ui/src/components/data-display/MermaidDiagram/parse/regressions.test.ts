import { describe, expect, it } from 'vitest'
import { parseMermaid, type FlowchartAst, type GanttAst } from '.'

const parse = <T>(src: string): T => {
  const r = parseMermaid(src)
  if (!r.ok) throw new Error(r.errors[0]!.message)
  return r.ast as T
}

describe('gantt directive lines with a colon', () => {
  it.each(['axisFormat %H:%M', 'tickInterval 1day:2', 'includes 2026-01-01 10:00', 'excludes weekends 10:00', 'weekend friday:x', 'weekday monday:x'])('skips "%s"', (line) => {
    expect(parse<GanttAst>(`gantt\n${line}\nA :2026-03-01, 1d`).tasks.map((t) => t.name)).toEqual(['A'])
  })
  it('still reads a task whose name starts with a directive word', () => {
    expect(parse<GanttAst>('gantt\nweekend deploy :2026-03-01, 1d').tasks.map((t) => t.name)).toEqual(['weekend deploy'])
  })
  it.each(['100000000d', '999999y'])('rejects the duration %s that leaves the date range', (duration) => {
    const r = parseMermaid(`gantt\nA :2026-03-01, ${duration}`)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors[0]!.message).toContain('too large')
  })
})

describe('flowchart links without spaces', () => {
  const links = (src: string) => parse<FlowchartAst>(`flowchart LR\n${src}`).edges.map((e) => [e.from, e.to, e.label, e.line])
  it('ends a class name before an arrow', () => {
    expect(links('A:::hot-->B')).toEqual([['A', 'B', undefined, 'solid']])
    expect(links('A-->B:::hot-->C')).toEqual([['A', 'B', undefined, 'solid'], ['B', 'C', undefined, 'solid']])
    expect(parse<FlowchartAst>('flowchart LR\nA:::very-hot-->B').nodes[0]!.classes).toEqual(['very-hot'])
  })
  it.each([
    ['A--yes-->B', 'solid'], ['A==yes==>B', 'thick'], ['A-.yes.->B', 'dotted'], ['A--yes---B', 'solid'],
  ])('reads %s as link text', (src, line) => {
    expect(links(src)).toEqual([['A', 'B', 'yes', line]])
  })
  it('keeps "--o" a circle end and rejects a lone "--"', () => {
    expect(parse<FlowchartAst>('flowchart LR\nA--oB').edges[0]!.head).toBe('circle')
    expect(parseMermaid('flowchart LR\nA--B').ok).toBe(false)
  })
})
