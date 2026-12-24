/**
 * A requirement listed in a component's docs (`requires`) is a promise that it is enforced. Each one needs an asserted
 * rule id, in `requires-cases.ts` or as a literal in the folder's tests, and so does each check written in the source.
 * Documenting a rule without asserting it fails here, and so does enforcing one without documenting it.
 */
import { describe, expect, it } from 'vitest'
import type { ComponentDoc } from '../docs-types'
import { CASES } from './requires-cases'

const docs = import.meta.glob<{ default: ComponentDoc }>('../components/**/*.docs.ts', { eager: true })
const tests = import.meta.glob('../components/**/*.test.ts', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>
const sources = import.meta.glob(['../components/**/*.{ts,vue}', '!../components/**/*.{test,docs}.ts'], { eager: true, query: '?raw', import: 'default' }) as Record<string, string>

const CHECK = /\b(?:violation|requireText|requireOneOf|useRequireAccessibleName|useRequiredParts|use\w+Contract)\s*(?:<[^>]*>)?\(/
/** A rule id quoted in a test, as in `rule: 'requires-label'`. */
const RULE_LITERAL = /['"`]((?:requires|unique|invalid)-[\w.-]+|[a-z]+-(?:shape|parts|missing|parse|order|length|array|count|position|id|time|value))['"`]/g

const folder = (path: string) => path.slice(0, path.lastIndexOf('/'))

describe('documented requirements are tested', () => {
  const withRequires = Object.entries(docs).filter(([, m]) => m.default.requires?.length)

  it('every component that enforces a check documents it', () => {
    const enforcing = new Set(Object.entries(sources).filter(([, text]) => CHECK.test(text)).map(([path]) => folder(path)))
    const undocumented = Object.entries(docs).filter(([path, m]) => enforcing.has(folder(path)) && !m.default.requires?.length)
    expect(enforcing.size).toBeGreaterThan(100)
    expect(undocumented.map(([, m]) => m.default.name)).toEqual([])
  })

  it('some components document requirements', () => expect(withRequires.length).toBeGreaterThan(0))

  const folders = new Map(Object.keys(sources).filter((p) => p.endsWith('.vue')).map((p) => [p.slice(p.lastIndexOf('/') + 1, -4), folder(p)]))

  /** Rule ids asserted for a folder, one entry per case, plus the ids only the folder's tests write out. */
  function asserted(dir: string): string[] {
    const group = dir.slice(0, dir.lastIndexOf('/')) // parts of a compound may be tested one level up
    const rules = CASES.filter(([component]) => folders.get(component) === dir).map(([, rule]) => rule)
    for (const [path, text] of Object.entries(tests)) {
      if (!path.startsWith(dir + '/') && path !== `${group}/contract.test.ts`) continue
      for (const [, rule] of text.matchAll(RULE_LITERAL)) if (!rules.includes(rule!)) rules.push(rule!)
    }
    return rules
  }

  it.each(withRequires.map(([path, m]) => [m.default.name, path, m.default.requires!.length] as const))('%s: one asserted rule per requirement', (name, path, count) => {
    const rules = asserted(folder(path))
    expect(rules.length, `${name} documents ${count} requirement(s) but only [${rules.join(', ')}] is asserted`).toBeGreaterThanOrEqual(count)
  })

  it('every check written in a component is asserted by rule id', () => {
    const everywhere = new Set(CASES.map(([, rule]) => rule))
    const documented = new Set(Object.keys(docs).map(folder))
    const missing: string[] = []
    for (const [path, text] of Object.entries(sources)) {
      const dir = folder(path)
      const rules = documented.has(dir) ? new Set(asserted(dir)) : everywhere
      text.split('\n').forEach((line, index) => {
        const written = [
          ...[...line.matchAll(/\bviolation\([^,]+,\s*'([^'$]+)'/g)].map((m) => m[1]!),
          ...[...line.matchAll(/\brequireText\([^,]+,\s*'([^'$]+)'/g)].map((m) => `requires-${m[1]}`),
          ...(/\buseRequireAccessibleName\(/.test(line) && !line.includes('function ') ? ['requires-accessible-name'] : []),
        ]
        for (const rule of written) if (!rules.has(rule)) missing.push(`${path.replace('../components/', '')}:${index + 1} ${rule}`)
      })
    }
    expect(missing).toEqual([])
  })
})
