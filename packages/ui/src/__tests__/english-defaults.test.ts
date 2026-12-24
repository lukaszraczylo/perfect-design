/**
 * A text default in `withDefaults` cannot follow a `ConfigProvider`. Built-in text goes through `useConfigText`
 * or `useConfigLabels`, and the prop has no default.
 */
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const sources = import.meta.glob<string>('../components/**/*.vue', { query: '?raw', import: 'default', eager: true })

/** Defaults that start with a capital but are not English text, as `<file>:<prop>`, each with the reason. */
const EXCEPTIONS: Record<string, string> = {}

const ENGLISH = /^[A-Z][a-z]/

/** `<prop>` names in the `withDefaults` blocks of an SFC whose default holds capitalised text. */
function englishDefaults(sfc: string): string[] {
  const script = [...sfc.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((match) => match[1]).join('\n')
  const found: string[] = []
  const holdsText = (node: ts.Node): boolean => {
    if (ts.isStringLiteralLike(node)) return ENGLISH.test(node.text)
    if (ts.isTemplateExpression(node)) return ENGLISH.test(node.head.text)
    return ts.forEachChild(node, (child) => holdsText(child) || undefined) ?? false
  }
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'withDefaults') {
      const defaults = node.arguments[1]
      if (defaults && ts.isObjectLiteralExpression(defaults)) {
        for (const property of defaults.properties) if (ts.isPropertyAssignment(property) && holdsText(property.initializer)) found.push(property.name.getText())
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile('sfc.ts', script, ts.ScriptTarget.Latest, true))
  return found
}

const found = Object.entries(sources).flatMap(([path, sfc]) => englishDefaults(sfc).map((prop) => `${path.replace('../components/', '')}:${prop}`))

describe('English text defaults', () => {
  it('reports a text default, in a string, a factory or a template literal', () => {
    const sfc = `<script setup lang="ts">
const props = withDefaults(defineProps<P>(), { a: 'Close', b: () => ['Monday'], c: \`Page \${1}\`, size: 'md', d: undefined, e: 'JSON' })
</script>`
    expect(englishDefaults(sfc)).toEqual(['a', 'b', 'c'])
  })

  it('reads the components', () => expect(Object.keys(sources).length).toBeGreaterThan(100))

  it('finds none in a component', () => expect(found.filter((entry) => !(entry in EXCEPTIONS))).toEqual([]))

  it('has no unused exception', () => expect(Object.keys(EXCEPTIONS).filter((entry) => !found.includes(entry))).toEqual([]))
})
