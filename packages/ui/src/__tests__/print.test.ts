import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(`${process.cwd()}/${path}`, 'utf8')
const css = read('src/styles/print.css')
const tokens = (text: string) => Object.fromEntries([...text.matchAll(/(--[a-z0-9-]+):\s*([^;!]+?)\s*(?:!important)?;/g)].map((m) => [m[1], m[2]]))

describe('print.css', () => {
  it('prints with the light core tokens', () => {
    const { '--radius': _radius, ...light } = tokens(/^:root \{([\s\S]*?)^\}/m.exec(read('src/styles/theme.css'))![1])
    const core = Object.fromEntries(Object.entries(tokens(css)).filter(([name]) => !name.startsWith('--code-')))
    expect(core).toEqual(light)
  })

  it('prints every colour of a code theme as dark text without a surface', () => {
    const names = Object.keys(tokens(read('src/styles/code-themes.css'))).filter((name) => name.startsWith('--code-'))
    const code = Object.fromEntries(Object.entries(tokens(css)).filter(([name]) => name.startsWith('--code-')))
    expect(Object.keys(code).sort()).toEqual(names.sort())
    for (const [name, value] of Object.entries(code)) expect(value, name).toBe(/^--code-(bg|header)$/.test(name) ? 'transparent' : tokens(css)['--foreground'])
  })

  it('changes nothing outside print', () => {
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').trim()
    expect(rules).toMatch(/^@media print \{[\s\S]*\}$/)
    expect(rules.match(/@media/g)).toHaveLength(1)
  })

  it('is exported', () => {
    expect(JSON.parse(read('package.json')).exports['./print.css']).toBe('./src/styles/print.css')
  })

  it('names only slots that a component renders', async () => {
    const sources = import.meta.glob<string>('../components/**/*.vue', { query: '?raw', import: 'default', eager: true })
    const all = Object.values(sources).join('\n')
    const slots = [...new Set([...css.matchAll(/data-slot="([a-z-]+)"/g)].map((m) => m[1]))]
    expect(slots.filter((slot) => !all.includes(`"${slot}"`) && !all.includes(`'${slot}'`))).toEqual([])
  })
})
