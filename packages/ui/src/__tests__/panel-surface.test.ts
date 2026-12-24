import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

// jsdom cannot resolve `var()` across elements, so the test compares which rule sets the variable last.
const theme = readFileSync(resolve(process.cwd(), 'src/styles/theme.css'), 'utf8')
const rules = [...theme.matchAll(/^ {2}(\S.*) \{ --pd-surface: var\((--[\w-]+)\); \}$/gm)].map((m) => ({ selector: m[1]!, token: m[2]! }))
const style = document.createElement('style')
style.textContent = rules.map((r) => `${r.selector} { --pd-surface: ${r.token}; }`).join('\n')

/** The token that the nearest matching element resolves, as inheritance does in a browser. */
function surface(html: string): string {
  document.head.append(style)
  document.body.innerHTML = html
  for (let el = document.querySelector('i')!.parentElement; el; el = el.parentElement) {
    const own = getComputedStyle(el).getPropertyValue('--pd-surface').trim()
    if (rules.some((r) => el!.matches(r.selector))) return own
  }
  return '--background'
}
afterEach(() => {
  style.remove()
  document.body.innerHTML = ''
})

describe('--pd-surface', () => {
  it.each([
    ['the page', '<div><i></i></div>', '--background'],
    ['a card', '<div data-slot="card"><i></i></div>', '--card'],
    ['a filled card', '<div data-slot="card" data-variant="filled"><i></i></div>', '--muted'],
    ['an outline card in a dialog', '<div data-slot="dialog-content"><div data-slot="card" data-variant="outline"><i></i></div></div>', '--popover'],
    ['a dark region in a card', '<div data-slot="card"><div class="dark"><i></i></div></div>', '--background'],
    ['a palette region in a card', '<div data-slot="card"><div data-palette="graphite"><i></i></div></div>', '--background'],
    ['a card that is itself the region', '<div data-slot="card" class="dark" data-theme="lime"><i></i></div>', '--card'],
    ['a dialog that is itself the region', '<div data-slot="dialog-content" data-style="raw"><i></i></div>', '--popover'],
  ])('%s', (_, html, token) => expect(surface(html)).toBe(token))
})
