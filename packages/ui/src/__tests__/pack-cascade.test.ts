/**
 * Cascade guard: compiles the shipped CSS with Tailwind, then resolves custom properties the way a browser does
 * (specificity, layers, order, inheritance, var() at the declaring element). Token-name checks cannot see a pack that
 * loses to Tailwind's inlined theme value or to a more specific palette selector.
 */
import { compile } from '@tailwindcss/node'
import { readFileSync } from 'node:fs'
import { resolve as resolvePath } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { THEME_PALETTES } from '../lib/palettes'
import { THEME_ACCENTS, THEME_STYLES } from '../stores/theme'
import { over, parseColor, ratio } from './contrast-helpers'

const stylesDir = resolvePath(process.cwd(), 'src/styles')
const accents = THEME_ACCENTS.filter((a) => a !== 'default')
const palettes = THEME_PALETTES.filter((p) => p !== 'default')

interface Rule {
  selectors: { text: string; spec: number }[]
  decls: [string, string][]
  layered: boolean
  coarse: boolean
  order: number
}
let rules: Rule[] = []
let coarsePointer = false

/** Split at top-level commas. */
function list(text: string): string[] {
  const out: string[] = []
  let depth = 0
  let from = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(') depth++
    else if (text[i] === ')') depth--
    else if (text[i] === ',' && !depth) {
      out.push(text.slice(from, i).trim())
      from = i + 1
    }
  }
  out.push(text.slice(from).trim())
  return out.filter(Boolean)
}

/** Selectors Level 4 specificity, packed as ids*10000 + classes*100 + types. */
function specificity(selector: string): number {
  let total = 0
  let rest = ''
  for (let i = 0; i < selector.length; i++) {
    const fn = /^:(is|not|has|where)\(/.exec(selector.slice(i))
    if (!fn) {
      rest += selector[i]
      continue
    }
    let depth = 1
    let j = i + fn[0].length
    for (; j < selector.length && depth; j++) depth += selector[j] === '(' ? 1 : selector[j] === ')' ? -1 : 0
    if (fn[1] !== 'where') total += Math.max(...list(selector.slice(i + fn[0].length, j - 1)).map(specificity))
    i = j - 1
    rest += ' '
  }
  const attrs = rest.match(/\[[^\]]*\]/g)?.length ?? 0
  const bare = rest.replace(/\[[^\]]*\]/g, '').replace(/::[\w-]+/g, '')
  const ids = bare.match(/#[\w-]+/g)?.length ?? 0
  const classes = (bare.match(/\.(?:\\.|[\w-])+/g)?.length ?? 0) + (bare.match(/:[\w-]+/g)?.length ?? 0)
  const types = bare.match(/(?:^|[\s>+~])[a-z][\w-]*/g)?.length ?? 0
  return total + ids * 10000 + (attrs + classes) * 100 + types
}

function parse(css: string) {
  const out: Rule[] = []
  let order = 0
  const walk = (body: string, layered: boolean, coarse: boolean) => {
    let i = 0
    while (i < body.length) {
      const open = body.indexOf('{', i)
      if (open < 0) break
      let prelude = body.slice(i, open)
      prelude = prelude.slice(prelude.lastIndexOf(';') + 1).trim()
      let depth = 1
      let j = open + 1
      for (; j < body.length && depth; j++) depth += body[j] === '{' ? 1 : body[j] === '}' ? -1 : 0
      const inner = body.slice(open + 1, j - 1)
      i = j
      if (prelude.startsWith('@layer')) walk(inner, true, coarse)
      else if (prelude.startsWith('@media')) {
        if (/^@media\s*\(pointer:\s*coarse\)$/.test(prelude)) walk(inner, layered, true)
      } else if (!prelude.startsWith('@')) {
        const decls = inner
          .replace(/[^;{}]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '')
          .split(';')
          .map((d) => d.split(/:(.*)/s))
          .filter((d) => d.length > 1)
          .map((d): [string, string] => [d[0].trim(), d[1].trim()])
        out.push({ selectors: list(prelude).map((text) => ({ text, spec: specificity(text) })), decls, layered, coarse, order: order++ })
      }
    }
  }
  walk(css.replace(/\/\*[\s\S]*?\*\//g, ''), false, false)
  return out
}

const matches = (el: Element, selector: string) => {
  if (selector.includes('::') || selector.includes('&')) return false
  try {
    return el.matches(selector)
  } catch {
    return false
  }
}

/** The winning declaration of `prop` on this element itself. */
function declared(el: Element, prop: string): string | undefined {
  let best: { value: string; rank: number[] } | undefined
  for (const rule of rules) {
    if (rule.coarse && !coarsePointer) continue
    const value = rule.decls.findLast(([name]) => name === prop)?.[1]
    if (value === undefined) continue
    const hits = rule.selectors.filter((s) => matches(el, s.text))
    if (!hits.length) continue
    const rank = [rule.layered ? 0 : 1, Math.max(...hits.map((s) => s.spec)), rule.order]
    if (!best || rank[0] > best.rank[0] || (rank[0] === best.rank[0] && (rank[1] > best.rank[1] || (rank[1] === best.rank[1] && rank[2] > best.rank[2])))) best = { value, rank }
  }
  return best?.value
}

/** Replace var() references, resolving each at `el`. */
function substitute(el: Element, value: string): string {
  const at = value.indexOf('var(')
  if (at < 0) return value
  let depth = 1
  let j = at + 4
  for (; j < value.length && depth; j++) depth += value[j] === '(' ? 1 : value[j] === ')' ? -1 : 0
  const [name, ...fallback] = list(value.slice(at + 4, j - 1))
  const found = custom(el, name) ?? (fallback.length ? substitute(el, fallback.join(', ')) : '')
  return value.slice(0, at) + found + substitute(el, value.slice(j))
}

/** Computed value of a custom property; `initial` and undeclared both read as undefined. */
function custom(el: Element | null, prop: string): string | undefined {
  for (let node = el; node; node = node.parentElement) {
    const value = declared(node, prop)
    if (value === 'initial') return undefined
    if (value !== undefined) return substitute(node, value)
  }
  return undefined
}

const root = document.documentElement
const reset = () => {
  for (const name of [...root.getAttributeNames()]) root.removeAttribute(name)
  root.innerHTML = '<head></head><body></body>'
  coarsePointer = false
}
const setRoot = (attrs: Record<string, string | undefined>, dark = false) => {
  reset()
  for (const [k, v] of Object.entries(attrs)) if (v) root.setAttribute(k, v)
  root.classList.toggle('dark', dark)
  return root
}
const child = (attrs: Record<string, string>, parent: Element = document.body) => {
  const el = document.createElement('div')
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  parent.appendChild(el)
  return el
}

beforeAll(async () => {
  const imports = ['tailwindcss', './theme.css', ...accents.map((a) => `./themes/${a}.css`), './palettes.css', './fonts.css', './packs.css']
  const compiler = await compile(imports.map((i) => `@import "${i}";`).join('\n'), { base: stylesDir, onDependency: () => {} })
  rules = parse(compiler.build(['shadow-xs', 'shadow-sm', 'shadow-md', 'shadow-lg', 'shadow-xl', 'shadow-red-500', 'text-md']))
})
beforeEach(reset)

const shadow = (el: Element, size: string) => {
  el.classList.add(`shadow-${size}`)
  const value = custom(el, '--tw-shadow')!
  el.classList.remove(`shadow-${size}`)
  return value
}
const SIZES = ['xs', 'sm', 'md', 'lg', 'xl']
const core = () => Object.fromEntries(SIZES.map((s) => [s, shadow(child({}, setRoot({}).querySelector('body')!), s)]))

describe('shadow utilities follow the style pack', () => {
  it('the core look has the soft shadow', () => {
    expect(core().md).toMatch(/^0 4px 8px -2px /)
  })

  it.each([
    ['raw', { xs: /^2px 2px 0 0 /, sm: /^2px 2px 0 0 /, md: /^4px 4px 0 0 /, lg: /^6px 6px 0 0 /, xl: /^8px 8px 0 0 / }],
    ['editorial', { xs: /^0 0 transparent$/, md: /^0 0 0 1px /, lg: /^0 0 0 1px / }],
    ['terminal', { sm: /^0 0 transparent$/, md: /^0 0 0 1px /, lg: /^0 0 0 1px / }],
    ['workbench', { xs: /^0 0 transparent$/, md: /^0 0 0 1px [^,]+, 0 4px 12px -4px /, lg: /^0 0 0 1px [^,]+, 0 8px 20px -6px / }],
    ['tactile', { xs: /^inset 0 1px 0 /, sm: /^inset 0 1px 0 /, md: /^inset 0 1px 0 /, lg: /^inset 0 1px 0 / }],
  ])('%s replaces the shadows on <html> and on a region', (style, want) => {
    for (const [size, pattern] of Object.entries(want)) {
      expect(shadow(child({}, setRoot({ 'data-style': style }).querySelector('body')!), size), `html ${size}`).toMatch(pattern)
      reset()
      expect(shadow(child({}, child({ 'data-style': style })), size), `region ${size}`).toMatch(pattern)
    }
  })

  it.each(THEME_STYLES)('%s never yields `none`, which would invalidate the whole box-shadow and drop focus rings', (style) => {
    const el = child({}, child({ 'data-style': style }))
    for (const size of SIZES) expect(shadow(el, size), size).not.toBe('none')
  })

  it.each(['quiet', 'contrast'])('%s keeps the core shadows, also inside another pack', (style) => {
    const want = core()
    reset()
    const inner = child({}, child({ 'data-style': style }, child({ 'data-style': style === 'quiet' ? 'raw' : 'quiet' })))
    for (const size of SIZES) expect(shadow(inner, size), size).toBe(want[size])
  })

  it('shadow-<colour> still recolours the core shadow', () => {
    const el = child({ class: 'shadow-md shadow-red-500' })
    expect(custom(el, '--tw-shadow')).toContain(custom(el, '--tw-shadow-color')!)
    expect(custom(el, '--tw-shadow')).not.toContain(custom(el, '--shadow-color')!)
  })
})

const PAIRS: [string, string, number][] = [
  ['foreground', 'background', 7], ['card-foreground', 'card', 7], ['popover-foreground', 'popover', 7],
  ['muted-foreground', 'background', 7], ['muted-foreground', 'card', 7], ['secondary-foreground', 'secondary', 7],
  ['border', 'background', 3], ['input', 'background', 4.5], ['input', 'card', 4.5],
]
const failures = (el: Element) =>
  PAIRS.flatMap(([fg, bg, min]) => {
    const back = parseColor(custom(el, `--${bg}`)!).rgb
    const r = ratio(over(parseColor(custom(el, `--${fg}`)!), back), back)
    return r >= min ? [] : [`${fg} on ${bg}: ${r.toFixed(2)} < ${min}`]
  })
/** Error text on a dark field: controls tint their surface with `dark:bg-input/30`. */
const errorOnField = (el: Element, page: string) => {
  const input = { ...parseColor(custom(el, '--input')!), alpha: 0.3 }
  const field = over(input, parseColor(custom(el, page)!).rgb)
  return ratio(parseColor(custom(el, '--destructive')!).rgb, field)
}
const skins = [
  ...palettes.map((p) => [`palette ${p}`, { 'data-palette': p }] as const),
  ...accents.map((a) => [`accent ${a}`, { 'data-theme': a }] as const),
]

describe.each([['light', false], ['dark', true]] as const)('contrast and raw beat every palette and accent (%s)', (_mode, dark) => {
  it.each(skins)('contrast on <html> with %s', (_name, attrs) => {
    expect(failures(setRoot({ ...attrs, 'data-style': 'contrast' }, dark))).toEqual([])
  })

  it.each(skins)('contrast on <html> with a %s region', (_name, attrs) => {
    setRoot({ 'data-style': 'contrast' }, dark)
    expect(failures(child(attrs))).toEqual([])
  })

  it.each(skins)('raw keeps ink borders and square corners with %s', (_name, attrs) => {
    const el = setRoot({ ...attrs, 'data-style': 'raw' }, dark)
    expect(custom(el, '--border')).toBe(custom(el, '--foreground'))
    expect(custom(el, '--radius')).toBe('0px')
  })
})

describe('a dark region in a light page', () => {
  it.each([['no skin', {}], ...skins] as const)('contrast keeps its ratios with %s', (_name, attrs) => {
    setRoot({ 'data-style': 'contrast' })
    const region = child({ ...attrs, class: 'dark' })
    expect(failures(region)).toEqual([])
    expect(failures(child({}, region))).toEqual([])
    expect(failures(child(attrs, region))).toEqual([])
    expect(failures(child({ ...attrs, class: 'dark' }, child({ 'data-style': 'contrast' }, setRoot({}).querySelector('body')!)))).toEqual([])
  })

  it('raw uses the ink of the region for its borders', () => {
    setRoot({ 'data-style': 'raw' })
    const region = child({ class: 'dark' })
    expect(custom(region, '--border')).toBe(custom(region, '--foreground'))
  })

  it.each(['contrast', 'raw'])('a quiet scope there has the core dark colours (%s)', (style) => {
    const names = ['--foreground', '--muted-foreground', '--border', '--input', '--destructive']
    const want = names.map((n) => custom(setRoot({}, true), n))
    setRoot({ 'data-style': style })
    const inside = child({ 'data-style': 'quiet' }, child({ class: 'dark' }))
    const same = child({ 'data-style': 'quiet', class: 'dark' })
    for (const el of [inside, same]) expect(names.map((n) => custom(el, n))).toEqual(want)
  })
})

it.each([['no skin', {}], ...skins] as const)('contrast: error text on a dark field is at least 4.5:1 with %s', (_name, attrs) => {
  const page = setRoot({ ...attrs, 'data-style': 'contrast' }, true)
  for (const surface of ['--background', '--card', '--popover']) expect(errorOnField(page, surface), surface).toBeGreaterThanOrEqual(4.5)
})

const token = (el: Element, name = '--primary') => custom(el, name)

describe('regions', () => {
  it.each(accents)('data-theme="%s" on a region recolours it, light and dark', (accent) => {
    for (const dark of [false, true]) {
      const want = token(setRoot({ 'data-theme': accent }, dark))
      setRoot({}, dark)
      expect(token(child({ 'data-theme': accent })), `dark=${dark}`).toBe(want)
    }
    const want = token(setRoot({ 'data-theme': accent }, true))
    reset()
    expect(token(child({ 'data-theme': accent, class: 'dark' })), 'same element').toBe(want)
  })

  it.each(palettes)('<div class="dark" data-palette="%s"> in a light page is dark', (palette) => {
    const want = token(setRoot({ 'data-palette': palette }, true), '--background')
    reset()
    expect(token(child({ 'data-palette': palette, class: 'dark' }), '--background')).toBe(want)
  })

  it('data-palette="default" restores the core colours inside a palette', () => {
    for (const dark of [false, true]) {
      const names = ['--background', '--foreground', '--primary', '--muted']
      const want = names.map((n) => token(setRoot({}, dark), n))
      setRoot({ 'data-palette': 'harbor' }, dark)
      const el = child({ 'data-palette': 'default' })
      expect(names.map((n) => token(el, n))).toEqual(want)
    }
  })
})

describe('quiet scope', () => {
  const colours = ['--foreground', '--muted-foreground', '--border', '--input', '--destructive']

  it.each([false, true])('keeps the palette colours (dark %s)', (dark) => {
    const page = setRoot({ 'data-palette': 'saffron' }, dark)
    const want = colours.map((n) => token(page, n))
    const scope = child({ 'data-style': 'quiet' })
    expect(colours.map((n) => token(scope, n))).toEqual(want)
  })

  it('keeps the page font', () => {
    setRoot({ 'data-font': 'serif' })
    const scope = child({ 'data-style': 'quiet' })
    expect(token(scope, '--font-sans')).toBe(token(root, '--font-sans'))
    expect(token(scope, '--font-sans')).toContain('Iowan')
  })

  it.each([false, true])('restores the core colours inside contrast (dark %s)', (dark) => {
    const want = colours.map((n) => token(setRoot({}, dark), n))
    setRoot({ 'data-style': 'contrast' }, dark)
    const scope = child({ 'data-style': 'quiet' })
    expect(colours.map((n) => token(scope, n))).toEqual(want)
  })

  it.each(['terminal', 'editorial'])('restores the core font inside %s', (style) => {
    setRoot({})
    const want = [token(root, '--font-sans'), token(root, '--font-display')]
    const scope = child({ 'data-style': 'quiet' }, child({ 'data-style': style }))
    expect([token(scope, '--font-sans'), token(scope, '--font-display')]).toEqual(want)
  })
})

describe('coarse pointers', () => {
  it.each(['workbench', 'terminal'])('%s keeps form text at 16px', (style) => {
    setRoot({ 'data-style': style })
    coarsePointer = true
    expect(token(root, '--text-md')).toBe('1rem')
  })
})
