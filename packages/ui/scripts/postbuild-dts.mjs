// Repairs the emitted declarations for strict consumers and writes the opt-in global component types.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const dist = resolve(dirname(fileURLToPath(import.meta.url)), '../dist')
const files = readdirSync(dist, { recursive: true })
  .filter((name) => name.endsWith('.d.ts') && name !== 'global.d.ts')
  .map((name) => join(dist, name))

/** nodenext needs full file names: `./x` becomes `./x.js`, a folder `./x/index.js`. */
function fullSpecifier(from, specifier) {
  if (/\.(js|css|json)$/.test(specifier)) return specifier
  const target = resolve(dirname(from), specifier)
  if (existsSync(`${target}.d.ts`)) return `${specifier}.js`
  if (existsSync(join(target, 'index.d.ts'))) return `${specifier.replace(/\/$/, '')}/index.js`
  throw new Error(`${from}: no declaration for '${specifier}'`)
}

function specifierOf(node) {
  if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) return node.moduleSpecifier
  if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) return node.argument.literal
  return undefined
}

const acceptsUndefined = (type) =>
  type.kind === ts.SyntaxKind.AnyKeyword ||
  type.kind === ts.SyntaxKind.UnknownKeyword ||
  type.kind === ts.SyntaxKind.UndefinedKeyword ||
  (ts.isUnionTypeNode(type) && type.types.some(acceptsUndefined))

function rewrite(file) {
  const text = readFileSync(file, 'utf8')
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
  const edits = []

  const visit = (node) => {
    // Internal template refs name types a consumer does not have; nothing public reads them.
    if (ts.isPropertySignature(node) && node.name.getText(source) === '__VLS_TemplateRefs') {
      edits.push([node.getFullStart(), node.end, ''])
      return
    }
    const specifier = specifierOf(node)
    if (specifier && specifier.text.startsWith('.')) {
      edits.push([specifier.getStart(source) + 1, specifier.end - 1, fullSpecifier(file, specifier.text)])
    }
    // exactOptionalPropertyTypes: a forwarded `undefined` must be accepted wherever a prop may be left out.
    if (ts.isPropertySignature(node) && node.questionToken && node.type && !acceptsUndefined(node.type)) {
      const start = node.type.getStart(source)
      edits.push([start, start, '('], [node.type.end, node.type.end, ') | undefined'])
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  if (!edits.length) return

  // Right to left keeps earlier offsets valid. At one position the closing edit must land before the opening one.
  edits.sort((a, b) => b[0] - a[0] || b[1] - a[1])
  let out = text
  for (const [start, end, replacement] of edits) out = out.slice(0, start) + replacement + out.slice(end)
  writeFileSync(file, out)
}

/** `GlobalComponents` for every component the package entry exports, for apps that register them globally. */
function writeGlobalTypes() {
  const entry = join(dist, 'index.d.ts')
  const program = ts.createProgram([entry], {
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    skipLibCheck: true,
  })
  const checker = program.getTypeChecker()
  const barrel = checker.getSymbolAtLocation(program.getSourceFile(entry))
  const components = checker
    .getExportsOfModule(barrel)
    .filter((symbol) => {
      const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
      return target.declarations?.some((d) => d.getSourceFile().fileName.endsWith('.vue.d.ts'))
        && target.flags & ts.SymbolFlags.Value
    })
    .map((symbol) => symbol.name)
    .sort()
  if (!components.length) throw new Error('no components found in the package entry')

  writeFileSync(
    join(dist, 'global.d.ts'),
    [
      '// Opt in with "types": ["@perfect-design/ui/global"] in tsconfig when components are registered globally.',
      "import type * as ui from './index.js'",
      '',
      "declare module 'vue' {",
      '  export interface GlobalComponents {',
      ...components.map((name) => `    ${name}: typeof ui.${name}`),
      '  }',
      '}',
      '',
    ].join('\n'),
  )
  return components.length
}

files.forEach(rewrite)
console.log(`declarations: ${files.length} files, ${writeGlobalTypes()} global components`)
