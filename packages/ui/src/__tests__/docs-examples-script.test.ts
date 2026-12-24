/**
 * A copied example must run: every name its template takes from `state()` has to be declared in the `script` shown on
 * the Code tab.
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
    const offenders = doc.examples.filter((ex) => undeclared(ex).length)
    expect(offenders.map((ex) => `${ex.title}: ${undeclared(ex).join(', ')}`)).toEqual([])
  })
})
