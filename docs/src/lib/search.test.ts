import { describe, expect, it } from 'vitest'
import type { DocEntry } from './registry'
import { searchDocs } from './search'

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

  it('copes with a navigation index that has no part names yet', () => {
    expect(searchDocs('card header', [entry('Card')])).toEqual([])
  })
})
