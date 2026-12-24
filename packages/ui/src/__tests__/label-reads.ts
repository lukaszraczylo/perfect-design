import ts from 'typescript'

export interface Read {
  file: string
  prefix: string
  names: string[]
  plurals: string[]
  defaults: Record<string, string>
}

export const sources = import.meta.glob(['../**/*.{ts,vue}', '!../**/*.{test,docs}.ts', '!../__tests__/**', '!../**/*.d.ts'], { eager: true, query: '?raw', import: 'default' }) as Record<string, string>
const modules = import.meta.glob(['../**/*.ts', '!../**/*.{test,docs}.ts', '!../__tests__/**', '!../**/*.d.ts'])

export const script = (file: string, source: string) => (file.endsWith('.vue') ? [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n') : source)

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

/** Position of the English defaults in the arguments of each helper. */
const DEFAULTS_AT: Record<string, number> = { useConfigLabels: 1, useConfigText: 2 }

/** Evaluates the constant expressions a component passes to these helpers, following local constants and imports. */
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

export async function labelReads(): Promise<Read[]> {
  const reads: Read[] = []
  for (const [file, source] of Object.entries(sources)) {
    const code = script(file, source)
    if (!/useConfig(Labels|Text)/.test(code)) continue
    const tree = ts.createSourceFile(file, code, ts.ScriptTarget.ESNext, true)
    const calls: ts.CallExpression[] = []
    const visit = (n: ts.Node) => {
      // The helper itself forwards its parameters, it reads no key of its own.
      if (ts.isFunctionDeclaration(n) && n.name && n.name.text in DEFAULTS_AT) return
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text in DEFAULTS_AT) calls.push(n)
      ts.forEachChild(n, visit)
    }
    visit(tree)
    const evaluate = evaluator(file, tree)
    for (const call of calls) {
      const at = DEFAULTS_AT[(call.expression as ts.Identifier).text]!
      const [prefix, defaults, plurals] = [call.arguments[0], call.arguments[at], call.arguments[at + 1]]
      const texts = (await evaluate(defaults!)) as Record<string, string>
      reads.push({
        file,
        defaults: texts,
        prefix: (await evaluate(prefix!)) as string,
        names: Object.keys(texts),
        plurals: plurals ? [...((await evaluate(plurals)) as string[])] : [],
      })
    }
  }
  return reads
}
