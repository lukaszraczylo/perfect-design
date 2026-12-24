import { describe, expect, it } from 'vitest'
import type { DocEntry } from './registry'
import { entries as registry } from './registry'
import { searchDocs, SYNONYMS } from './search'

const entry = (name: string, extra: Partial<DocEntry> = {}): DocEntry => ({
  name,
  slug: name.toLowerCase(),
  group: 'forms',
  subgroup: 'Sample',
  summary: 'Sample component.',
  status: 'stable',
  examples: 1,
  parts: 0,
  replaces: [],
  file: `${name}.docs.ts`,
  ...extra,
})

const entries = [
  entry('Card', { partNames: ['CardHeader', 'CardTitle'] }),
  entry('DatePicker'),
  entry('DateRangePicker'),
  entry('Dialog', { partNames: ['DialogTitle'], summary: 'A modal window.' }),
  entry('InstallTabs'),
]
const find = (q: string) => searchDocs(q, entries)

describe('searchDocs', () => {
  it('finds a component from its spaced name', () => {
    expect(find('date picker')[0]).toMatchObject({ label: 'DatePicker', to: '/components/forms/datepicker' })
    expect(find('date range')[0].label).toBe('DateRangePicker')
  })

  it('finds a compound part and links to its component', () => {
    expect(find('CardHeader')[0]).toMatchObject({ label: 'CardHeader', hint: 'part of Card', to: '/components/forms/card' })
    expect(find('dialog title')[0].label).toBe('DialogTitle')
  })

  it('finds guides and foundation pages, by title or keyword', () => {
    expect(find('install')[0]).toMatchObject({ label: 'Getting started', to: '/guides/getting-started' })
    expect(find('style packs')[0].to).toBe('/foundations/styles')
    expect(find('ssr')[0].to).toBe('/guides/ssr')
  })

  it('still matches summaries', () => {
    expect(find('modal window').map((h) => h.label)).toContain('Dialog')
  })

  it('returns nothing for blank or unknown input, and at most eight hits', () => {
    expect(find('   ')).toEqual([])
    expect(find('zzzz')).toEqual([])
    expect(searchDocs('sample', Array.from({ length: 20 }, (_, i) => entry(`Sample${i}`)))).toHaveLength(8)
  })

  it.each([['modal', 'Dialog'], ['drawer', 'Sheet'], ['snackbar', 'Toaster'], ['autocomplete', 'Combobox'], ['otp', 'PinInput'], ['dual listbox', 'TransferList'], ['input mask', 'MaskedInput'], ['timestamp', 'DateTimePicker'], ['appearance', 'ThemeSettings']])('finds %s under its other name', (query, name) => {
    expect(searchDocs(query, [...entries, ...['Sheet', 'Toaster', 'Combobox', 'PinInput', 'TransferList', 'MaskedInput', 'DateTimePicker', 'ThemeSettings'].map((n) => entry(n))])[0].label).toBe(name)
  })

  it('finds a component by a whole prop name, once', () => {
    const words = { Card: ['selectable'], Dialog: ['selectable', 'open'] }
    expect(searchDocs('selectable', entries, words)).toEqual([
      { label: 'Card', hint: 'has selectable', to: '/components/forms/card' },
      { label: 'Dialog', hint: 'has selectable', to: '/components/forms/dialog' },
    ])
    expect(searchDocs('selec', entries, words)).toEqual([])
  })

  it('finds a colour token, also from its utility class', () => {
    for (const query of ['muted', 'bg-muted']) expect(find(query)[0]).toMatchObject({ label: 'muted', to: '/foundations/colors' })
  })

  it('names other words only for components that exist', () => {
    const real = new Set(registry.map((e) => e.name))
    expect(Object.keys(SYNONYMS).filter((name) => !real.has(name))).toEqual([])
  })

  it('copes with a navigation index that has no part names yet', () => {
    expect(searchDocs('card header', [entry('Card')])).toEqual([])
  })
})
