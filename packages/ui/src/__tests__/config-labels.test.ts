import ts from 'typescript'
import { beforeAll, describe, expect, it } from 'vitest'
import { pluralKeys } from '../lib/plural'
import { CONFIG_LABEL_KEYS } from '../components/layout/ConfigProvider/labelKeys'
import providerDoc from '../components/layout/ConfigProvider/ConfigProvider.docs'

interface Read {
  file: string
  prefix: string
  names: string[]
  plurals: string[]
}

const sources = import.meta.glob(['../**/*.{ts,vue}', '!../**/*.{test,docs}.ts', '!../__tests__/**', '!../**/*.d.ts'], { eager: true, query: '?raw', import: 'default' }) as Record<string, string>
const modules = import.meta.glob(['../**/*.ts', '!../**/*.{test,docs}.ts', '!../__tests__/**', '!../**/*.d.ts'])

const script = (file: string, source: string) => (file.endsWith('.vue') ? [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n') : source)

function resolve(from: string, specifier: string): string {
  const parts = from.split('/').slice(0, -1)
  for (const part of specifier.split('/')) {
    if (part === '.') continue
    if (part === '..' && parts.length && parts.at(-1) !== '..') parts.pop()
    else parts.push(part)
  }
  const base = parts.join('/')
  const found = [`${base}.ts`, `${base}/index.ts`, base].find((path) => path in modules)
  if (!found) throw new Error(`cannot resolve ${specifier} from ${from}`)
  return found
}

/** Evaluates the constant expressions a component passes to `useConfigLabels`, following local constants and imports. */
function evaluator(file: string, tree: ts.SourceFile) {
  const locals = new Map<string, ts.Expression>()
  const imports = new Map<string, { from: string; name: string }>()
  for (const statement of tree.statements) {
    if (ts.isVariableStatement(statement)) {
      for (const d of statement.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer) locals.set(d.name.text, d.initializer)
    }
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier) && statement.moduleSpecifier.text.startsWith('.')) {
      const bindings = statement.importClause?.namedBindings
      if (bindings && ts.isNamedImports(bindings)) for (const e of bindings.elements) imports.set(e.name.text, { from: statement.moduleSpecifier.text, name: (e.propertyName ?? e.name).text })
    }
  }
  async function evaluate(node: ts.Expression): Promise<unknown> {
    const scope = new Map<string, unknown>()
    const names = new Set<string>()
    const visit = (n: ts.Node): void => {
      if (ts.isPropertyAssignment(n)) return visit(n.initializer)
      if (ts.isPropertyAccessExpression(n)) return visit(n.expression)
      if (ts.isIdentifier(n) && (locals.has(n.text) || imports.has(n.text))) names.add(n.text)
      ts.forEachChild(n, visit)
    }
    visit(node)
    for (const name of names) {
      const imported = imports.get(name)
      scope.set(name, imported ? ((await modules[resolve(file, imported.from)]!()) as Record<string, unknown>)[imported.name] : await evaluate(locals.get(name)!))
    }
    const js = ts.transpileModule(`(${node.getText(tree)})`, { compilerOptions: { target: ts.ScriptTarget.ESNext } }).outputText.trim().replace(/;$/, '')
    return new Function(...scope.keys(), `return ${js}`)(...scope.values())
  }
  return evaluate
}

async function labelReads(): Promise<Read[]> {
  const reads: Read[] = []
  for (const [file, source] of Object.entries(sources)) {
    const code = script(file, source)
    if (!code.includes('useConfigLabels')) continue
    const tree = ts.createSourceFile(file, code, ts.ScriptTarget.ESNext, true)
    const calls: ts.CallExpression[] = []
    const visit = (n: ts.Node) => {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'useConfigLabels') calls.push(n)
      ts.forEachChild(n, visit)
    }
    visit(tree)
    const evaluate = evaluator(file, tree)
    for (const call of calls) {
      const [prefix, defaults, plurals] = call.arguments
      reads.push({
        file,
        prefix: (await evaluate(prefix!)) as string,
        names: Object.keys((await evaluate(defaults!)) as object),
        plurals: plurals ? [...((await evaluate(plurals)) as string[])] : [],
      })
    }
  }
  return reads
}

/** Every `<prefix>.<name>` a component reads, plural category forms included. */
const keysOf = ({ prefix, names, plurals }: Read) => [...new Set([...names, ...plurals.flatMap(pluralKeys)])].map((name) => `${prefix}.${name}`)

const registered = new Set(
  Object.entries(CONFIG_LABEL_KEYS as Record<string, readonly string[]>).flatMap(([prefix, names]) => names.flatMap((name) => (name.endsWith('*') ? pluralKeys(name.slice(0, -1)) : [name])).map((name) => `${prefix}.${name}`)),
)

describe('ConfigProvider label keys', () => {
  let reads: Read[] = []
  beforeAll(async () => {
    reads = await labelReads()
  })

  it('finds every useConfigLabels call', () => {
    const calls = Object.entries(sources).reduce((sum, [file, source]) => (file.endsWith('ConfigProvider/config.ts') ? sum : sum + (script(file, source).match(/\buseConfigLabels\(/g)?.length ?? 0)), 0)
    expect(calls).toBeGreaterThan(80)
    expect(reads).toHaveLength(calls)
  })

  it('registers every key a component reads', () => {
    const missing = reads.flatMap((read) => keysOf(read).filter((key) => !registered.has(key)).map((key) => `${key} (${read.file})`))
    expect(missing).toEqual([])
  })

  it('registers no key that nothing reads', () => {
    const read = new Set(reads.flatMap(keysOf))
    expect([...registered].filter((key) => !read.has(key))).toEqual([])
  })

  it('lists every registered key in the ConfigProvider docs', () => {
    const listed = new Set<string>()
    for (const [, prefix, names] of providerDoc.description!.matchAll(/`([\w.]+)\.((?:\w+\*?)(?:\|\w+\*?)*)`/g)) {
      for (const name of names!.split('|')) for (const key of name.endsWith('*') ? pluralKeys(name.slice(0, -1)) : [name]) listed.add(`${prefix}.${key}`)
    }
    expect(reads.flatMap(keysOf).filter((key) => !listed.has(key))).toEqual([])
  })
})
