import { afterEach, describe, expect, it, vi } from 'vitest'
import { createThemeBootScript, THEME_STORAGE_KEY, themeBootScript } from './index'

const root = document.documentElement
const run = (saved: unknown, prefersDark = false) => {
  if (saved === undefined) localStorage.removeItem(THEME_STORAGE_KEY)
  else localStorage.setItem(THEME_STORAGE_KEY, typeof saved === 'string' ? saved : JSON.stringify(saved))
  vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: prefersDark } as MediaQueryList)
  new Function(themeBootScript)()
  return { dark: root.classList.contains('dark'), theme: root.getAttribute('data-theme'), style: root.getAttribute('data-style'), palette: root.getAttribute('data-palette'), font: root.getAttribute('data-font'), corner: root.getAttribute('data-corner'), surface: root.getAttribute('data-surface'), code: root.getAttribute('data-code-theme') }
}

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  root.classList.remove('dark')
  root.removeAttribute('data-pd-boot-dark')
  root.removeAttribute('data-theme')
  for (const a of ['data-style', 'data-palette', 'data-font', 'data-corner', 'data-surface', 'data-code-theme']) root.removeAttribute(a)
})

describe('themeBootScript', () => {
  it.each([
    { name: 'saved dark, accent and pack', saved: { mode: 'dark', accent: 'emerald', style: 'workbench' }, prefersDark: false, want: { dark: true, theme: 'emerald', style: 'workbench', palette: null, font: null, corner: null, surface: null, code: null } },
    { name: 'system mode follows the OS', saved: { mode: 'system' }, prefersDark: true, want: { dark: true, theme: null, style: null, palette: null, font: null, corner: null, surface: null, code: null } },
    { name: 'nothing saved, light OS', saved: undefined, prefersDark: false, want: { dark: false, theme: null, style: null, palette: null, font: null, corner: null, surface: null, code: null } },
    { name: 'explicit light beats a dark OS', saved: { mode: 'light' }, prefersDark: true, want: { dark: false, theme: null, style: null, palette: null, font: null, corner: null, surface: null, code: null } },
    { name: 'defaults set no attribute', saved: { mode: 'light', accent: 'default', style: 'quiet' }, prefersDark: false, want: { dark: false, theme: null, style: null, palette: null, font: null, corner: null, surface: null, code: null } },
    { name: 'unknown values are ignored', saved: { accent: 'x" onload="alert(1)', style: 'neon' }, prefersDark: false, want: { dark: false, theme: null, style: null, palette: null, font: null, corner: null, surface: null, code: null } },
    { name: 'corrupt JSON is ignored', saved: '{not json', prefersDark: false, want: { dark: false, theme: null, style: null, palette: null, font: null, corner: null, surface: null, code: null } },
    { name: 'palette, font and code theme', saved: { palette: 'harbor', font: 'serif', codeTheme: 'midnight' }, prefersDark: false, want: { dark: false, theme: null, style: null, palette: 'harbor', font: 'serif', corner: null, surface: null, code: 'midnight' } },
    { name: 'corner shape', saved: { corner: 'squircle' }, prefersDark: false, want: { dark: false, theme: null, style: null, palette: null, font: null, corner: 'squircle', surface: null, code: null } },
    { name: 'glass surface', saved: { surface: 'glass' }, prefersDark: false, want: { dark: false, theme: null, style: null, palette: null, font: null, corner: null, surface: 'glass', code: null } },
    { name: 'the default surface sets no attribute', saved: { surface: 'solid' }, prefersDark: false, want: { dark: false, theme: null, style: null, palette: null, font: null, corner: null, surface: null, code: null } },
    { name: 'the default corner sets no attribute', saved: { corner: 'round' }, prefersDark: false, want: { dark: false, theme: null, style: null, palette: null, font: null, corner: null, surface: null, code: null } },
    { name: 'a stored palette wins over a stored accent', saved: { accent: 'rose', palette: 'graphite' }, prefersDark: false, want: { dark: false, theme: null, style: null, palette: 'graphite', font: null, corner: null, surface: null, code: null } },
  ])('$name', ({ saved, prefersDark, want }) => {
    expect(run(saved, prefersDark)).toEqual(want)
  })

  it('survives blocked storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    expect(() => new Function(themeBootScript)()).not.toThrow()
  })

  it.each([
    ['storage throws', () => vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('SecurityError') })],
    ['the stored value is null', () => localStorage.setItem(THEME_STORAGE_KEY, 'null')],
  ])('still follows a dark OS when %s', (_name, arrange) => {
    arrange()
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList)
    new Function(themeBootScript)()
    expect(root.classList.contains('dark')).toBe(true)
  })

  it('keeps the saved accent when the saved palette no longer exists', () => {
    expect(run({ accent: 'emerald', palette: 'removed' }).theme).toBe('emerald')
  })

  it('contains no closing script tag', () => {
    expect(themeBootScript).not.toMatch(/<\/script/i)
  })
})

describe('createThemeBootScript', () => {
  const boot = (script: string, prefersDark = false) => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: prefersDark } as MediaQueryList)
    new Function(script)()
  }

  it('without options it equals themeBootScript', () => {
    expect(createThemeBootScript()).toBe(themeBootScript)
  })

  it('applies defaults when nothing is saved, and saved values over them', () => {
    const script = createThemeBootScript({ defaults: { mode: 'dark', accent: 'rose', style: 'workbench' } })
    boot(script)
    expect([root.classList.contains('dark'), root.getAttribute('data-theme'), root.getAttribute('data-style')]).toEqual([true, 'rose', 'workbench'])
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ mode: 'light', accent: 'default', style: 'raw' }))
    boot(script)
    expect([root.classList.contains('dark'), root.getAttribute('data-theme'), root.getAttribute('data-style')]).toEqual([false, null, 'raw'])
  })

  it('reads its own storage key', () => {
    localStorage.setItem('kestrel-theme', JSON.stringify({ accent: 'emerald' }))
    boot(createThemeBootScript({ storageKey: 'kestrel-theme' }))
    expect(root.getAttribute('data-theme')).toBe('emerald')
  })

  it('cannot be closed early by a hostile default or key', () => {
    const script = createThemeBootScript({ storageKey: '</script><b>', defaults: { accent: '</script>' as never } })
    expect(script).not.toMatch(/<\/script/i)
    expect(() => boot(script)).not.toThrow()
  })

  it('keeps a dark class written in the HTML when no mode is saved', () => {
    root.className = 'dark'
    boot(themeBootScript)
    expect(root.classList.contains('dark')).toBe(true)
    expect(root.hasAttribute('data-pd-boot-dark')).toBe(false)
  })

  it('marks a dark class it added for a dark OS, so init() does not read it as a choice', () => {
    boot(themeBootScript, true)
    expect(root.classList.contains('dark')).toBe(true)
    expect(root.hasAttribute('data-pd-boot-dark')).toBe(true)
  })
})
