import { faCircleHalfStroke, faRss } from '@fortawesome/free-solid-svg-icons'
import { describe, expect, it } from 'vitest'
import { reactive, ref } from 'vue'
import { stateScript, withScripts } from './exampleScript'

describe('stateScript()', () => {
  it('declares plain values, refs and reactive objects with their types', () => {
    const script = stateScript(
      { items: [{ label: 'One', off: undefined, 'data-id': 1 }], last: ref(null), post: reactive({ ok: true }) },
      { types: { items: 'Item[]', last: 'string | null' } },
    )
    expect(script).toBe("const items: Item[] = [{ label: 'One', 'data-id': 1 }]\nconst last = ref<string | null>(null)\nconst post = reactive({ ok: true })")
  })

  it('names icons by their export and imports one that is itself the state key', () => {
    expect(stateScript({ faRss, links: [{ icon: faCircleHalfStroke }] }, { icons: 'icon-module' })).toBe(
      "import { faRss } from 'icon-module'\nconst links = [{ icon: faCircleHalfStroke }]",
    )
  })

  it('refuses an icon key without a module to import it from', () => {
    expect(() => stateScript({ faRss })).toThrow('faRss')
  })

  it('escapes quotes and newlines, and keeps NaN and empty containers', () => {
    expect(stateScript({ a: 'it\'s "x"\n', b: Number.NaN, c: [], d: {} })).toBe('const a = \'it\\\'s "x"\\n\'\nconst b = Number.NaN\nconst c = []\nconst d = {}')
  })

  it('wraps long data one entry per line without dropping any', () => {
    const rows = Array.from({ length: 6 }, (_, i) => ({ label: `Sample row ${i}`, value: i }))
    const script = stateScript({ rows })
    expect(script.split('\n')).toHaveLength(8)
    expect(script).toContain("label: 'Sample row 5'")
  })

  it('names one file per distinct inline image', () => {
    expect(stateScript({ a: 'data:image/svg+xml,1', b: 'data:image/svg+xml,2', c: 'data:image/svg+xml,1' })).toBe(
      "const a = '/sample-1.svg'\nconst b = '/sample-2.svg'\nconst c = '/sample-1.svg'",
    )
  })

  it('uses the given source for a key and refuses a function without one', () => {
    expect(stateScript({ go: () => {} }, { source: { go: 'function go() {}' } })).toBe('function go() {}')
    expect(() => stateScript({ go: () => {} })).toThrow('"go"')
  })
})

describe('withScripts()', () => {
  it('adds a script only to examples that have state', () => {
    const [plain, stateful] = withScripts([
      { title: 'Plain', code: '<p />' },
      { title: 'State', code: '<p />', state: () => ({ n: 1 }) },
    ])
    expect(plain!.script).toBeUndefined()
    expect(stateful!.script).toBe('const n = 1')
  })
})
