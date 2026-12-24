/**
 * A copied example must run: every name its template takes from `state()` has to be declared in the `script` shown on
 * the Code tab. `UNDECLARED` lists the examples that do not do this yet; it only ever shrinks.
 */
import { compile, NodeTypes, parse, type RootNode, type TemplateChildNode } from '@vue/compiler-dom'
import { createPinia, setActivePinia } from 'pinia'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { isReactive, isRef, reactive, ref } from 'vue'
import type { ComponentDoc } from '../docs-types'

const docs = Object.values(import.meta.glob<{ default: ComponentDoc }>('../components/**/*.docs.ts', { eager: true })).map((m) => m.default)

function declared(script: string): Set<string> {
  const names = new Set<string>()
  const bind = (name: ts.BindingName) => {
    if (ts.isIdentifier(name)) names.add(name.text)
    else for (const el of name.elements) if (ts.isBindingElement(el)) bind(el.name)
  }
  for (const node of ts.createSourceFile('example.ts', script, ts.ScriptTarget.Latest, true).statements) {
    if (ts.isVariableStatement(node)) node.declarationList.declarations.forEach((d) => bind(d.name))
    else if ((ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node)) && node.name) names.add(node.name.text)
    else if (ts.isImportDeclaration(node)) {
      const clause = node.importClause
      if (clause?.name) names.add(clause.name.text)
      const bindings = clause?.namedBindings
      if (bindings && ts.isNamespaceImport(bindings)) names.add(bindings.name.text)
      else bindings?.elements.forEach((el) => names.add(el.name.text))
    }
  }
  return names
}

type Example = { code: string; script?: string; state?: () => Record<string, unknown> }

function undeclared(ex: Example): string[] {
  setActivePinia(createPinia())
  const keys = Object.keys(ex.state?.() ?? {})
  if (!keys.length) return []
  // With prefixed identifiers the compiler writes `_ctx.name` for everything the template takes from the component.
  const { code } = compile(ex.code, { mode: 'module', prefixIdentifiers: true })
  const used = new Set([...code.matchAll(/_ctx\.([A-Za-z_$][\w$]*)/g)].map((m) => m[1]!))
  const shown = declared(ex.script ?? '')
  return keys.filter((key) => used.has(key) && !shown.has(key))
}

/** `v-model` targets that the live demo cannot update: it writes through `proxyRefs`, so a plain value stays as it was. */
function deadModels(ex: Example): string[] {
  setActivePinia(createPinia())
  const state = ex.state?.() ?? {}
  const targets: string[] = []
  const walk = (node: TemplateChildNode | RootNode) => {
    if (node.type === NodeTypes.ELEMENT) {
      for (const prop of node.props) {
        if (prop.type === NodeTypes.DIRECTIVE && prop.name === 'model' && prop.exp?.type === NodeTypes.SIMPLE_EXPRESSION) targets.push(prop.exp.content.trim())
      }
    }
    if ('children' in node) for (const child of node.children) if (typeof child === 'object') walk(child as TemplateChildNode)
  }
  walk(parse(ex.code))
  return targets.filter((target) => {
    const root = /^[A-Za-z_$][\w$]*/.exec(target)?.[0]
    if (!root || !(root in state) || isReactive(state)) return false
    const value = state[root]
    return !isRef(value) && !(target !== root && isReactive(value))
  })
}

const UNDECLARED: Record<string, string[]> = {
  Alert: ['Dismissible'],
  AppHeader: ['With mobile menu'],
  AppShell: ['Mobile drawer (below lg)', 'Collapsible sidebar with toggle'],
  Avatar: ['Status and custom fallback'],
  BoardColumn: ['Drag and drop board'],
  BrandLink: ['Icon and name', 'In an AppHeader brand slot', 'Router link', 'Sizes'],
  Breadcrumb: ['Items API'],
  Button: ['Soft variant', 'Sizes and icons', 'Rounded (pill)', 'Icon placement', 'Loading'],
  CalendarHeatmap: ['A range across two years'],
  ChatThread: ['Locale, time zone and right to left'],
  Chip: ['Variants'],
  Collapsible: ['Controlled with icon'],
  ComparisonTable: ['Realistic: grouped features with a highlighted plan', 'Variant: default', 'Variant: striped', 'Variant: bordered', 'Variant: minimal', 'Size: sm', 'Size: lg', 'Sticky header', 'Sticky first column (default)', 'Footer row (column-footer slot)', 'Custom cells (cell slot) and localised labels'],
  ConfigProvider: ['Blur media in a region'],
  ConfirmDialog: ['Promise-based with useConfirm()'],
  CookieConsent: ['Realistic: remember the choice'],
  DocsSidebar: ['Basic', 'Compact and rail', 'Driven by state'],
  FaqList: ['Realistic: single-open with a default and toggle events'],
  FeatureCard: ['Minimal', 'With link', 'Variant: card', 'Variant: bordered', 'Variant: flat', 'Variant: icon-left', 'Variant: icon-top', 'Variant: icon-badge', 'Variant: minimal', 'Variant: highlight', 'Centred alignment', 'Sizes', 'Tones', 'Shapes', 'Realistic: unequal emphasis in a grid'],
  FeatureGrid: ['Slot with links, four columns', 'Layout: grid with two columns and a card variant', 'Layout: list', 'Layout: alternating with the media slot', 'Layout: centered', 'Layout: with-heading', 'Gap, size, tone and shape', 'Custom heading slot', 'Realistic: six features with a highlighted item'],
  FileDropzone: ['Multiple with limits and custom content'],
  FilterBar: ['Empty and uncontrolled', 'Variants', 'Sizes', 'URL query round trip', 'Limit, disabled and custom wording', 'Narrow container and long values', 'FilterChip on its own'],
  Icon: ['Sizes and colour', 'Decorative and labelled', 'Spinning'],
  IconButton: ['Variants and sizes', 'Loading indicator', 'Loading', 'Sizes', 'Shapes'],
  ImageGrid: ['Static 16:9 grid', 'Grid variant: portrait tiles, large gap', 'Masonry variant', 'Featured variant', 'Tight gallery without gaps', 'Shape gallery: rounded, square', 'Square tiles in a featured layout', 'Blurred, reveal per image'],
  InputGroup: ['Icon and attached button'],
  InstallTabs: ['Realistic: controlled with localised labels', 'Minimal variant', 'Contained variant', 'Small size', 'Large size, contained'],
  JsonViewer: ['Copy path feedback'],
  KpiTile: ['Icons, sparkline and loading'],
  Lightbox: ['Controlled index, no looping', 'Blurred, revealable'],
  List: ['Leading, description, trailing and interactive', 'Card rows'],
  Markdown: ['Streaming simulation'],
  ModelPicker: ['Groups as data', 'Groups with a group key', 'Uncontrolled with a default', 'In a Field with an empty state', 'Variants', 'Sizes and shapes', 'Status', 'Custom row'],
  MultiSelect: ['Chips overflow (+N more)', 'Maximum selections', 'Sizes', 'Variants and shapes', 'Status', 'Without search, without actions', 'In a Field: invalid and disabled'],
  NavLink: ['Icon and badge, sidebar style', 'Collapsed, icon only'],
  NumberedSteps: ['Basic: how it works', 'Default: vertical, padded numbers, custom step', 'Cards variant, four columns', 'Timeline variant', 'Horizontal variant', 'Minimal variant (no boxes)', 'With-media variant', 'With-media variant using the media slot', 'Sizes', 'Tones', 'Tones on the timeline marker', 'Shapes', 'Align', 'Combined: small, success, square, minimal'],
  PageHeader: ['With actions and breadcrumb'],
  PageLoadingBar: ['Toggle with a button'],
  PricingGrid: ['Billing toggle (uncontrolled)', 'Billing toggle with v-model:billing', 'Billing toggle with localised labels', 'Card variant: compact, four columns', 'Card variant: outline'],
  PricingTable: ['Realistic: grouped features, CTA and billing toggle', 'Billing toggle with v-model:billing', 'Without a toggle (single price per plan)', 'Footer CTA row (repeatCta)', 'Table variant: striped, size sm', 'Table variant: bordered', 'Sticky header', 'Sticky first column (default)'],
  PromptInput: ['Attach button, actions and footer'],
  SiteFooter: ['Columns and legal row', 'With social and description', 'Simple (one row)', 'Centered', 'Minimal', 'Newsletter column', 'Mega', 'Split: brand half and link half', 'Size gallery: sm, md, lg', 'Align gallery: start, center, end', 'Muted tone', 'Dark tone'],
  SocialLinks: ['Basic: icon links', 'Realistic: large, same tab', 'Ghost variant (default)', 'Plain variant', 'Outline variant', 'Filled variant, large', 'Centered row', 'Vertical column, aligned to the end'],
  StatCounter: ['Decimals, prefix and fallback'],
  TableOfContents: ['Basic', 'Variants', 'Sizes', 'Controlled active section'],
  TeamGrid: ['Align'],
  Testimonial: ['Variant card (default), image avatar in a grid', 'Variant avatar-left'],
  Timeline: ['Status tones and icons', 'Size gallery: compact, default, large', 'Variant gallery: default, outline, solid'],
  Toaster: ['Six position presets'],
  Toggle: ['Variants and sizes'],
  ToggleGroup: ['Single selection', 'Multiple selection'],
  Tree: ['Controlled with icons', 'Compact', 'Checkboxes', 'Connector lines', 'Size gallery: sm, md, lg', 'Variant gallery: default, lines, boxed', 'Everything combined'],
  VisuallyHidden: ['Label for an icon-only button'],
}

describe('undeclared()', () => {
  const state = () => ({ rows: [], open: false })
  it('reports state the template reads and the script does not declare', () => {
    expect(undeclared({ code: '<DataTable :rows="rows" v-model:open="open" />', state })).toEqual(['rows', 'open'])
  })
  it('accepts declarations and imports', () => {
    const script = "import { rows } from './sample'\nconst [open] = useToggle()"
    expect(undeclared({ code: '<DataTable :rows="rows" v-model:open="open" />', script, state })).toEqual([])
  })
  it('ignores loop variables, slot props and unused state', () => {
    expect(undeclared({ code: '<li v-for="rows in 3">{{ rows }}</li>', state })).toEqual([])
    expect(undeclared({ code: '<Field v-slot="{ open }">{{ open }}</Field>', state })).toEqual([])
    expect(undeclared({ code: '<p>Sample</p>', state })).toEqual([])
  })
})

describe('deadModels()', () => {
  it('reports a plain value bound with v-model, with or without an argument', () => {
    const state = () => ({ mode: 'light', open: false, form: { name: '' } })
    expect(deadModels({ code: '<ThemeToggle v-model="mode" /><Dialog v-model:open="open" /><Input v-model="form.name" />', state })).toEqual(['mode', 'open', 'form.name'])
  })
  it('accepts refs, paths into a reactive object and a reactive state', () => {
    const code = '<Input v-model="mode" /><Input v-model="form.name" /><Input v-model="user.name" />'
    expect(deadModels({ code, state: () => ({ mode: ref(''), form: reactive({ name: '' }), user: ref({ name: '' }) }) })).toEqual([])
    expect(deadModels({ code, state: () => reactive({ mode: '', form: { name: '' }, user: { name: '' } }) })).toEqual([])
  })
  it('ignores a target that does not come from the state', () => {
    expect(deadModels({ code: '<Input v-for="row in rows" v-model="row.name" />', state: () => ({ rows: reactive([]) }) })).toEqual([])
  })
})

describe('docs examples update what v-model writes', () => {
  it.each(docs.map((d) => [d.name, d] as const))('%s', (_name, doc) => {
    expect(doc.examples.flatMap((ex) => deadModels(ex).map((target) => `${ex.title}: ${target}`))).toEqual([])
  })
})

describe('docs examples declare the state their template uses', () => {
  it.each(docs.map((d) => [d.name, d] as const))('%s', (name, doc) => {
    const allowed = UNDECLARED[name] ?? []
    const offenders = doc.examples.filter((ex) => !allowed.includes(ex.title) && undeclared(ex).length)
    expect(offenders.map((ex) => `${ex.title}: ${undeclared(ex).join(', ')}`)).toEqual([])
  })
})
