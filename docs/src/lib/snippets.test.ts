import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SNIPPETS } from './snippets'

const ui = resolve(process.cwd(), '../packages/ui/package.json')
const stylesheets = Object.keys((JSON.parse(readFileSync(ui, 'utf8')) as { exports: Record<string, unknown> }).exports).filter(
  // A `*` export is one file per choice; the single-file entries are what an app wires up once.
  (key) => key.endsWith('.css') && !key.includes('*'),
)

describe('getting started CSS', () => {
  it.each(stylesheets)('imports %s', (sheet) => {
    expect(SNIPPETS.css).toContain(`@import "@perfect-design/ui/${sheet.slice(2)}"`)
  })

  it('imports palettes before packs, and packs before fonts, as the cascade requires', () => {
    const at = (name: string) => SNIPPETS.css.indexOf(`/ui/${name}"`)
    expect(at('palettes.css')).toBeLessThan(at('packs.css'))
    expect(at('packs.css')).toBeLessThan(at('fonts.css'))
  })
})

describe('server rendering snippets', () => {
  it('passes the same theme options to the boot script and the store', () => {
    expect(SNIPPETS.ssrTheme).toContain('createThemeBootScript(themeOptions)')
    expect(SNIPPETS.ssrTheme).toContain('init(themeOptions)')
  })
})

describe('theme and toast snippets', () => {
  it('passes the same options to the store and the boot script', () => {
    expect(SNIPPETS.themeDefaults).toContain('init(themeOptions)')
    expect(SNIPPETS.themeDefaults).toContain('createThemeBootScript(themeOptions)')
  })

  it('themes a region with data-theme', () => {
    expect(SNIPPETS.themeRegion).toContain('<section data-theme="emerald"')
  })

  it('shows both toast update and promise', () => {
    expect(SNIPPETS.toasts).toContain('toasts.promise(')
    expect(SNIPPETS.toasts).toContain('toasts.update(')
  })
})
