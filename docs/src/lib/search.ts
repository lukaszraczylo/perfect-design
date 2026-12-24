import { FOUNDATION_TOPICS, GUIDE_TOPICS } from '@/router'
import type { DocEntry } from './registry'

export interface SearchHit {
  label: string
  hint: string
  to: string
}

const LIMIT = 8

/** Words people type that a page title does not contain. */
const KEYWORDS: Record<string, string[]> = {
  'getting-started': ['install', 'setup', 'css', 'pinia'],
  customisation: ['override', 'variant', 'class'],
  migration: ['shadcn', 'upgrade'],
  contracts: ['strict mode', 'contracterror'],
  testing: ['vitest'],
  llm: ['llms.txt', 'prompt', 'agent'],
  ssr: ['ssr', 'server render', 'hydration', 'teleport'],
  colors: ['color', 'token'],
  themes: ['dark mode', 'accent', 'palette'],
  styles: ['style packs', 'density'],
}

const pages = [
  ...GUIDE_TOPICS.map((t) => ({ ...t, hint: 'Guide', to: `/guides/${t.id}` })),
  ...FOUNDATION_TOPICS.map((t) => ({ ...t, hint: 'Foundations', to: `/foundations/${t.id}` })),
]

/** `Date Picker`, `date-picker` and `DatePicker` compare equal. */
const compact = (text: string) => text.toLowerCase().replace(/[\s_-]+/g, '')

/** Rank of a name against the query, lower is better; `undefined` is no match. */
function rank(name: string, q: string): number | undefined {
  const n = compact(name)
  if (n === q) return 0
  if (n.startsWith(q)) return 1
  return n.includes(q) ? 2 : undefined
}

export function searchDocs(query: string, entries: readonly DocEntry[]): SearchHit[] {
  const text = query.trim().toLowerCase()
  const q = compact(text)
  if (!q) return []
  const found: (SearchHit & { score: number })[] = []
  const add = (score: number | undefined, hit: SearchHit) => {
    if (score !== undefined) found.push({ ...hit, score })
  }

  for (const page of pages) {
    const keyword = KEYWORDS[page.id]?.some((k) => compact(k) === q) ? 0 : undefined
    add(keyword ?? rank(page.title, q), { label: page.title, hint: page.hint, to: page.to })
  }
  for (const e of entries) {
    const to = `/components/${e.group}/${e.slug}`
    const inText = `${e.name} ${e.summary} ${e.subgroup} ${e.group}`.toLowerCase().includes(text) ? 4 : undefined
    add(rank(e.name, q) ?? inText, { label: e.name, hint: `${e.group} · ${e.subgroup}`, to })
    for (const part of e.partNames ?? []) {
      const score = rank(part, q)
      // A part ranks just behind a component that matches as well.
      add(score === undefined ? undefined : score + 0.5, { label: part, hint: `part of ${e.name}`, to })
    }
  }
  return found
    .sort((a, b) => a.score - b.score || a.label.localeCompare(b.label))
    .slice(0, LIMIT)
    .map(({ label, hint, to }) => ({ label, hint, to }))
}
