/** What the package entry exports, by kind. Read from the types, because Node cannot load the .vue files. */
import { join } from 'node:path'
import ts from 'typescript'

export interface LibraryExports {
  components: string[]
  values: string[]
  types: string[]
}

export function libraryExports(root: string): LibraryExports {
  const entry = join(root, 'packages/ui/src/index.ts')
  const program = ts.createProgram([entry], { module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ESNext, skipLibCheck: true, noEmit: true })
  const checker = program.getTypeChecker()
  const found: LibraryExports = { components: [], values: [], types: [] }
  for (const symbol of checker.getExportsOfModule(checker.getSymbolAtLocation(program.getSourceFile(entry)!)!)) {
    const declaration = symbol.declarations?.[0]
    const from = declaration && ts.isExportSpecifier(declaration) ? declaration.parent.parent.moduleSpecifier?.getText() : undefined
    if (from?.includes('.vue') && (declaration as ts.ExportSpecifier).propertyName?.text === 'default') {
      found.components.push(symbol.name)
      continue
    }
    if (declaration && ts.isExportSpecifier(declaration) && (declaration.isTypeOnly || declaration.parent.parent.isTypeOnly)) {
      found.types.push(symbol.name)
      continue
    }
    const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
    found[target.flags & ts.SymbolFlags.Value ? 'values' : 'types'].push(symbol.name)
  }
  if (!found.components.length) throw new Error('no components found in the package entry')
  for (const list of Object.values(found)) list.sort()
  return found
}
