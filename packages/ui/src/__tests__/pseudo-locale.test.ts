/**
 * Every docs example is mounted under a `ConfigProvider` that marks every label. A text or accessible name that still
 * reads as the English default of a label comes from a string that ignores the provider. Text the example writes itself
 * is not counted, and the locale is German so that `Intl` text is not English. Closed overlays render nothing, so their strings are not seen here.
 */
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { defineComponent, isRef, nextTick } from 'vue'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { CONFIG_LABEL_KEYS } from '../components/layout/ConfigProvider/labelKeys'
import type { ComponentDoc, ExampleDoc } from '../docs-types'
import { pluralKeys } from '../lib/plural'
import { allComponents } from '../registry'
import { labelReads } from './label-reads'

const docs = Object.values(import.meta.glob<{ default: ComponentDoc }>('../components/**/*.docs.ts', { eager: true })).map((m) => m.default)

const MARK = '¤'
const ATTRIBUTES = ['aria-label', 'aria-description', 'aria-roledescription', 'aria-valuetext', 'title', 'placeholder', 'alt']

/** Built-in strings that ignore the provider. The cause is in the component: remove the entry when it is fixed. */
const KNOWN: Record<string, readonly string[]> = {
  // feedback/AsyncBoundary/AsyncBoundary.vue:83 (`retryLabel`)
  AsyncBoundary: ['Try again'],
  // feedback/ErrorState/ErrorState.vue:71 (`retryLabel`)
  ErrorState: ['Try again'],
  // FieldStatusIcon.vue:14 shows FIELD_STATUS_TEXT (forms/Field/field-variants.ts:85), which no provider reaches
  Combobox: ['Warning'],
  // marketing/ComparisonTable/ComparisonTable.vue:77, ComparisonCell.vue:10
  ComparisonTable: ['Included', 'Not included'],
  // marketing/CookieConsent/CookieConsent.vue:55
  CookieConsent: ['Choose categories', 'Cookie categories'],
  // FieldStatusIcon.vue:14 shows FIELD_STATUS_TEXT (forms/Field/field-variants.ts:85), which no provider reaches
  CopyField: ['Warning'],
  // data-display/DataTable/DataTable.vue:55
  DataTable: ['Select all'],
  // FieldStatusIcon.vue:14 shows FIELD_STATUS_TEXT (forms/Field/field-variants.ts:85), which no provider reaches
  DateInput: ['Warning'],
  // marketing/FaqList/FaqList.vue:47
  FaqList: ['Question categories'],
  // FieldStatusIcon.vue:14 shows FIELD_STATUS_TEXT (forms/Field/field-variants.ts:85), which no provider reaches
  FileDropzone: ['Warning'],
  // forms/FilterBar/FilterChip.vue (removeName reads DEFAULT_LABELS, not the provider)
  FilterBar: ['Remove filter: Insured is Yes', 'Remove filter: Status is Booked'],
  // typography/FormattedNumber/FormattedNumber.vue:78 (`fallback`)
  FormattedNumber: ['n/a'],
  // marketing/Hero/Hero.vue:120
  Hero: ['main.ts code', 'zsh code'],
  // FieldStatusIcon.vue:14 shows FIELD_STATUS_TEXT (forms/Field/field-variants.ts:85), which no provider reaches
  Input: ['Warning'],
  // data-display/Leaderboard/Leaderboard.vue:138 (formatNumber fallback, format.ts:35)
  Leaderboard: ['n/a'],
  // render/flowchart.ts:115, render/state.ts:86 and :204, render/gantt.ts:196 (under data-display/MermaidDiagram)
  MermaidDiagram: ['Connections', 'End', 'Gantt chart with 5 tasks in 2 sections, from 2026-03-02 to 2026-04-09'],
  // FieldStatusIcon.vue:14 shows FIELD_STATUS_TEXT (forms/Field/field-variants.ts:85), which no provider reaches
  ModelPicker: ['Warning'],
  // FieldStatusIcon.vue:14 shows FIELD_STATUS_TEXT (forms/Field/field-variants.ts:85), which no provider reaches
  MultiSelect: ['Warning'],
  // FieldStatusIcon.vue:14 shows FIELD_STATUS_TEXT (forms/Field/field-variants.ts:85), which no provider reaches
  NativeSelect: ['Warning'],
  // forms/NumberInput/NumberInput.vue:69
  // FieldStatusIcon.vue:14 shows FIELD_STATUS_TEXT (forms/Field/field-variants.ts:85), which no provider reaches
  NumberInput: ['Decrease', 'Increase', 'Warning'],
  // FieldStatusIcon.vue:14 shows FIELD_STATUS_TEXT (forms/Field/field-variants.ts:85), which no provider reaches
  PasswordInput: ['Warning'],
  // FieldStatusIcon.vue:14 shows FIELD_STATUS_TEXT (forms/Field/field-variants.ts:85), which no provider reaches
  PinInput: ['Warning'],
  // marketing/PricingTable (no useConfigLabels)
  PricingTable: ['Included', 'Not included'],
  // forms/PromptInput/PromptInput.vue:80
  PromptInput: ['Over the character limit'],
  // FieldStatusIcon.vue:14 shows FIELD_STATUS_TEXT (forms/Field/field-variants.ts:85), which no provider reaches
  SearchInput: ['Warning'],
  // FieldStatusIcon.vue:14 shows FIELD_STATUS_TEXT (forms/Field/field-variants.ts:85), which no provider reaches
  Select: ['Warning'],
  // data-display/DataTable/TableCardControls.vue:61
  Table: ['Select all'],
  // forms/TagsInput/TagsInput.vue:76 (`removeLabel`)
  // FieldStatusIcon.vue:14 shows FIELD_STATUS_TEXT (forms/Field/field-variants.ts:85), which no provider reaches
  TagsInput: ['Remove first', 'Remove second', 'Remove filled', 'Remove ghost', 'Remove lg', 'Remove locked', 'Remove md', 'Remove one', 'Remove ops@example.com', 'Remove outline', 'Remove pill', 'Remove read-only', 'Remove sm', 'Remove square', 'Remove too', 'Remove two', 'Remove typescript', 'Remove underline', 'Remove vue', 'Remove xs', 'Warning'],
  // FieldStatusIcon.vue:14 shows FIELD_STATUS_TEXT (forms/Field/field-variants.ts:85), which no provider reaches
  TimeInput: ['Warning'],
  // FieldStatusIcon.vue:14 shows FIELD_STATUS_TEXT (forms/Field/field-variants.ts:85), which no provider reaches
  TreeSelect: ['Warning'],
  // forms/NumberInput/NumberInput.vue:69 (the input inside it)
  UsageEstimator: ['Decrease', 'Increase'],
}

/** Text an example composes itself, which reads like a label template. */
const OWN_TEXT: Record<string, readonly string[]> = {
  // item label of the example
  BulletChart: ['Over the end: 140 pts'],
  // slide text of the example
  Carousel: ['Slide 1 of 3'],
  // day labels come from `Intl` in the `locale` prop of the example
  ChatThread: ['Today', 'Yesterday'],
  // `labels` prop of the example
  Chip: ['Delete Sample tag'],
  // bound aria-label of the example
  Command: ['Search size lg', 'Search size md', 'Search size sm'],
  // bound chart label of the example
  FunnelChart: ['Sample data: bars'],
  // bound title of the example
  NewsletterSignup: ['Release notes, size lg', 'Release notes, size md', 'Release notes, size sm'],
  // readout of the example
  Rating: ['3 out of 5'],
  // the `status` value of the example, humanised
  StatusBadge: ['Failed', 'In progress', 'Running'],
  // row checkbox names of the example
  Table: ['Select Item A', 'Select Item B', 'Select Item C'],
  // bound chart label of the example
  WaterfallChart: ['Sample data: bars'],
}

interface Pattern {
  key: string
  re: RegExp
}

let patterns: Pattern[] = []
const labels: Record<string, string> = {}

beforeAll(async () => {
  const english = new Map<string, string>()
  for (const { prefix, defaults } of await labelReads()) for (const [name, text] of Object.entries(defaults)) if (text) english.set(`${prefix}.${name}`, text)
  for (const [key, text] of english) {
    const literal = text.replace(/\{\w+\}/g, '')
    // A template that is mostly placeholders would match any text.
    if (text !== literal && (literal.match(/[A-Za-z]/g)?.length ?? 0) < 4) continue
    const source = text.split(/\{\w+\}/).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^¤]+?')
    patterns.push({ key, re: new RegExp(`^${source}$`) })
  }
  // The exact strings first, so a match names the closest key.
  patterns = patterns.sort((a, b) => Number(a.re.source.includes('+?')) - Number(b.re.source.includes('+?')))
  for (const [prefix, names] of Object.entries(CONFIG_LABEL_KEYS as Record<string, readonly string[]>)) {
    for (const name of names) {
      const base = name.replace('*', '')
      const slots = english.get(`${prefix}.${base}`)?.match(/\{\w+\}/g) ?? []
      for (const key of name.endsWith('*') ? pluralKeys(base) : [base]) labels[`${prefix}.${key}`] = [`${MARK}${prefix}.${key}`, ...slots].join(' ')
    }
  }
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-03-10T12:00:00Z') })
})
afterAll(() => vi.useRealTimers())

function strings(root: Element): string[] {
  const out: string[] = []
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) if (!node.parentElement?.closest('pre, code, script, style')) out.push(node.textContent ?? '')
  for (const el of root.querySelectorAll('*')) for (const name of ATTRIBUTES) out.push(el.getAttribute(name) ?? '')
  return out.map((text) => text.replace(/\s+/g, ' ').trim()).filter(Boolean)
}

/** The strings held by example state. */
function written(value: unknown, seen = new Set<unknown>()): string {
  if (typeof value === 'string' || typeof value === 'function') return String(value)
  if (typeof value !== 'object' || value === null || seen.has(value)) return ''
  seen.add(value)
  if ('template' in value || 'render' in value || 'setup' in value) return ''
  return Object.entries(isRef(value) ? { value: value.value } : value).map(([key, entry]) => `${key}\n${written(entry, seen)}`).join('\n')
}

async function englishIn(example: ExampleDoc): Promise<string[]> {
  const state = example.state?.() ?? {}
  // Whatever the example wrote itself is its own content, not a built-in string.
  const own = `${example.code}\n${example.script ?? ''}\n${written(state)}`
  const Demo = defineComponent({
    components: allComponents,
    setup: () => ({ ...state, pseudoLabels: labels }),
    template: `<ConfigProvider locale="de-DE" :labels="pseudoLabels"><main><div>${example.code}</div></main></ConfigProvider>`,
  })
  const spies = (['warn', 'error'] as const).map((level) => vi.spyOn(console, level).mockImplementation(() => {}))
  const wrapper = mount(Demo, { global: { plugins: [createPinia()] }, attachTo: document.body })
  try {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
    return strings(document.body).flatMap((text) => {
      if (text.includes(MARK) || own.includes(text)) return []
      return patterns.some(({ re }) => re.test(text)) ? [text] : []
    })
  } finally {
    wrapper.unmount()
    document.body.innerHTML = ''
    spies.forEach((spy) => spy.mockRestore())
  }
}

describe('pseudo-locale', () => {
  it('reports an English default that ignores the provider, and accepts a translated one', async () => {
    const found = await englishIn({ title: 'ignored', code: '<button :aria-label="hidden">x</button>', state: () => ({ hidden: ['Close'].join('') }) })
    expect(found).toEqual([])
    const Fixed = defineComponent({ template: '<button aria-label="Close">x</button>' })
    expect(await englishIn({ title: 'fixed', code: '<component :is="Fixed" />', state: () => ({ Fixed }) })).toEqual(['Close'])
    expect(await englishIn({ title: 'translated', code: '<Dialog open><DialogContent><DialogTitle>Sample</DialogTitle></DialogContent></Dialog>' })).toEqual([])
  })

  it('names only documented components in its lists', () => {
    const names = new Set(docs.map((d) => d.name))
    expect([...Object.keys(KNOWN), ...Object.keys(OWN_TEXT)].filter((name) => !names.has(name))).toEqual([])
  })

  it.each(docs.map((d) => [d.name, d] as const))('%s', async (name, doc) => {
    const found = new Set<string>()
    for (const example of doc.examples) for (const text of await englishIn(example)) found.add(`${name}: ${text}`)
    const listed = [...(KNOWN[name] ?? []), ...(OWN_TEXT[name] ?? [])].map((text) => `${name}: ${text}`)
    expect([...found].filter((entry) => !listed.includes(entry))).toEqual([])
    expect(listed.filter((entry) => !found.has(entry))).toEqual([])
  })
})
