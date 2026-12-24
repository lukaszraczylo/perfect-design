import { describe, expect, it } from 'vitest'
import { MONTHS } from '../_diagram/ganttDates'
import { DEFAULT_MERMAID_LABELS } from './labels'
import { parseMermaid } from './parse'
import { renderModel } from './render'

const marked = Object.fromEntries(Object.entries(DEFAULT_MERMAID_LABELS).map(([key, text]) => [key, [`¤${key}`, ...(text.match(/\{\w+\}/g) ?? [])].join(' ')]))

// Names are one or two capitals, so any other word in the output comes from a renderer.
const SOURCES = [
  'flowchart LR\nsubgraph G\nA{B} -.-> C[(D)]\nend\nsubgraph H\nend\nC ==> E\nE ~~~ A',
  'sequenceDiagram\nactor A\nA-->>+B: C\nB-xA: D\nA-)B: E\nA->B: F\nA<<->>B: G\nNote over A: H\nNote left of A: I\nNote right of B: J\nactivate A\ndeactivate A\nB->>-A: K',
  'pie\n"A" : 1',
  'stateDiagram-v2\n[*] --> A\nA --> [*]\nstate B {\n[*] --> C\nC --> [*]\n--\nD\n}\nstate E <<fork>>\nstate F <<join>>\nstate G <<choice>>\nA --> B\nnote left of A : H\nnote right of A : I',
  'erDiagram\nA ||--o{ B : C\nB }|..o| D : E',
  'classDiagram\nnamespace NS {\nclass A\n}\nclass B {\n<<IF>>\n+C D*\n+E()\n}\nA <|-- B\nA *-- B\nA o-- B\nA --> B\nA -- B\nA <|.. B\nA ..> B\nA .. B\nA "1" --> "2" B\nnote for A "F"\nnote "G"',
  'gantt\nsection A\nB :crit, done, b, 2026-03-01, 2d\nC :active, after b, 2d\nD :milestone, 2026-03-05, 0d',
  'journey\nsection A\nB: 3: C',
  'mindmap\n  A\n    B',
  'timeline\nsection A\n1 : B\nsection C',
]

// the month names of the gantt axis are date formatting, not labels
const months = new RegExp(`\\b(${MONTHS.join('|')})\\b`, 'g')

describe('MermaidDiagram words', () => {
  it.each(SOURCES.map((source) => [source.split(/\s/)[0]!, source] as const))('%s takes every word of its drawing and text version from the labels', (_type, source) => {
    const parsed = parseMermaid(source)
    if (!parsed.ok) throw new Error(parsed.errors[0]!.message)
    const result = renderModel(parsed.ast, { labels: marked })
    if (!result.ok) throw new Error(result.error.message)
    const { summary, alt, items } = result.model
    const drawn = items.flatMap((item) => [...('lines' in item ? item.lines : []), ('title' in item ? item.title : undefined) ?? ''])
    const text = [summary, ...alt.sections.flatMap((section) => [section.title, ...section.items]), ...drawn].join('\n')
    expect(text.replace(/¤\w+/g, '').replace(months, '').match(/[A-Za-z]{3,}/g) ?? []).toEqual([])
  })
})
