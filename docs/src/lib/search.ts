import { FOUNDATION_TOPICS, GUIDE_TOPICS } from '@/router'
import type { DocEntry } from './registry'
import { COLOR_GROUPS } from './tokens'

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

/** Other names of a component, from other libraries and everyday words. */
export const SYNONYMS: Record<string, string[]> = {
  AccentPicker: ['brand colour'],
  Accordion: ['collapse', 'expander'],
  Alert: ['callout', 'notice'],
  AlertDialog: ['confirm', 'confirmation'],
  AppShell: ['layout', 'dashboard layout'],
  Badge: ['chip', 'pill', 'tag', 'label'],
  Carousel: ['slideshow', 'slider'],
  CodeBlock: ['syntax highlight', 'snippet'],
  Combobox: ['autocomplete', 'typeahead', 'searchable select'],
  Command: ['cmdk', 'command menu', 'spotlight'],
  DataTable: ['datagrid', 'sortable table'],
  DatePicker: ['calendar input', 'datepicker'],
  DateTimePicker: ['date and time', 'timestamp'],
  Dialog: ['modal', 'popup', 'lightbox'],
  DropdownMenu: ['menu', 'overflow menu', 'kebab'],
  FileDropzone: ['upload', 'file input', 'drag and drop'],
  Input: ['text field', 'textbox'],
  KpiTile: ['metric', 'stat card'],
  MaskedInput: ['input mask', 'phone number', 'card number'],
  MultiSelect: ['tags select', 'chips'],
  NumberInput: ['stepper', 'spinner', 'spinbutton'],
  PinInput: ['otp', 'one time code'],
  Popover: ['popup', 'flyout'],
  Progress: ['progress bar', 'loading bar'],
  SegmentedControl: ['button group', 'toggle group'],
  Select: ['dropdown', 'picker'],
  Separator: ['divider', 'rule'],
  Sheet: ['drawer', 'side panel', 'slideover'],
  Skeleton: ['placeholder', 'shimmer'],
  Slider: ['range'],
  Spinner: ['loader', 'loading'],
  Stepper: ['wizard', 'steps'],
  Switch: ['toggle'],
  Table: ['grid'],
  Textarea: ['multiline'],
  ThemeSettings: ['appearance', 'preferences'],
  ThemeToggle: ['dark mode'],
  Toaster: ['toast', 'snackbar', 'notification'],
  Tooltip: ['hint', 'title'],
  TransferList: ['dual listbox', 'shuttle', 'pick list'],
  Tree: ['tree view', 'file tree'],
}

const TOKENS = COLOR_GROUPS.flatMap((group) => group.tokens.map(({ name, usage }) => ({ name, usage })))

/** Prop and event names by component (generated/search.json). */
export type SearchWords = Record<string, string[]>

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

export function searchDocs(query: string, entries: readonly DocEntry[], words: SearchWords = {}): SearchHit[] {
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
    const synonym = SYNONYMS[e.name]?.find((s) => rank(s, q) !== undefined)
    // Another name counts as much as the real one, but the real one comes first.
    const alias = synonym === undefined ? undefined : rank(synonym, q)! + 0.25
    add(rank(e.name, q) ?? alias ?? inText, { label: e.name, hint: synonym && rank(e.name, q) === undefined ? `${synonym} · ${e.group}` : `${e.group} · ${e.subgroup}`, to })
    // Only a whole prop name, or every short query would list half the library.
    const prop = words[e.name]?.find((w) => compact(w) === q)
    if (prop && rank(e.name, q) === undefined && alias === undefined) add(3, { label: e.name, hint: `has ${prop}`, to })
    for (const part of e.partNames ?? []) {
      const score = rank(part, q)
      // A part ranks just behind a component that matches as well.
      add(score === undefined ? undefined : score + 0.5, { label: part, hint: `part of ${e.name}`, to })
    }
  }
  const token = q.replace(/^(bg|text|border|ring)(?=.)/, '')
  for (const { name, usage } of TOKENS) add(compact(name) === q || compact(name) === token ? 0.5 : undefined, { label: name, hint: `colour token · ${usage}`, to: '/foundations/colors' })
  const seen = new Set<string>()
  return found
    .sort((a, b) => a.score - b.score || a.label.localeCompare(b.label))
    .filter(({ label, to }) => !seen.has(label + to) && seen.add(label + to))
    .slice(0, LIMIT)
    .map(({ label, hint, to }) => ({ label, hint, to }))
}
