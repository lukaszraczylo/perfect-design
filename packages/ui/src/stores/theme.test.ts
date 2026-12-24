import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, nextTick, onMounted } from 'vue'
import { mount } from '@vue/test-utils'
import { THEME_CORNERS, THEME_FONTS, THEME_STORAGE_KEY, THEME_STYLES, THEME_SURFACES, useThemeStore } from './theme'
import { themeBootScript } from './theme-boot'

beforeEach(() => {
  localStorage.clear()
  document.documentElement.className = ''
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.removeAttribute('data-style')
  document.documentElement.removeAttribute('data-font')
  document.documentElement.removeAttribute('data-corner')
  document.documentElement.removeAttribute('data-surface')
  setActivePinia(createPinia())
})

/** A new page load: fresh Pinia and an <html> without the attributes the last store applied. */
function reload() {
  for (const a of document.documentElement.getAttributeNames()) document.documentElement.removeAttribute(a)
  setActivePinia(createPinia())
}

describe('useThemeStore', () => {
  it('defaults to system mode + default accent (resolved light when OS is light)', () => {
    const s = useThemeStore()
    expect(s.mode).toBe('system')
    expect(s.accent).toBe('default')
    expect(s.resolved).toBe('light')
    expect(s.isDark).toBe(false)
  })

  it('init applies dark class and data-theme, and persists', async () => {
    const s = useThemeStore()
    s.init()
    s.setMode('dark')
    s.setAccent('emerald')
    await nextTick()
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.getAttribute('data-theme')).toBe('emerald')
    expect(JSON.parse(localStorage.getItem(THEME_STORAGE_KEY)!)).toEqual({ mode: 'dark', accent: 'emerald', style: 'quiet', font: 'default', corner: 'round', surface: 'solid', palette: 'default', codeTheme: 'default' })
  })

  it('removes data-theme for the default accent', async () => {
    const s = useThemeStore()
    s.init()
    s.setAccent('rose')
    await nextTick()
    s.setAccent('default')
    await nextTick()
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
  })

  it('ignores invalid mode/accent values', () => {
    const s = useThemeStore()
    // @ts-expect-error invalid on purpose
    s.setMode('purple')
    // @ts-expect-error invalid on purpose
    s.setAccent('nope')
    expect(s.mode).toBe('system')
    expect(s.accent).toBe('default')
  })

  it('creation ignores persisted values (first client render matches server HTML) and init restores them', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ mode: 'dark', accent: 'indigo', style: 'raw' }))
    const s = useThemeStore()
    expect([s.mode, s.accent, s.style]).toEqual(['system', 'default', 'quiet'])
    s.init()
    expect([s.mode, s.accent, s.style]).toEqual(['dark', 'indigo', 'raw'])
    await nextTick()
    expect(JSON.parse(localStorage.getItem(THEME_STORAGE_KEY)!)).toEqual({ mode: 'dark', accent: 'indigo', style: 'raw' })
    expect(document.documentElement.getAttribute('data-theme')).toBe('indigo')
  })

  it('survives corrupt or invalid persisted data', () => {
    localStorage.setItem(THEME_STORAGE_KEY, '{not json')
    const first = useThemeStore()
    first.init()
    expect(first.mode).toBe('system')
    setActivePinia(createPinia())
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ mode: 5, accent: 'zzz' }))
    const s = useThemeStore()
    s.init()
    expect(s.mode).toBe('system')
    expect(s.accent).toBe('default')
  })

  it('cycleMode goes light → dark → system → light; toggle flips resolved', () => {
    const s = useThemeStore()
    s.setMode('light')
    s.cycleMode()
    expect(s.mode).toBe('dark')
    s.cycleMode()
    expect(s.mode).toBe('system')
    s.cycleMode()
    expect(s.mode).toBe('light')
    s.toggle()
    expect(s.mode).toBe('dark')
    s.toggle()
    expect(s.mode).toBe('light')
  })

  it('follows the OS preference in system mode', async () => {
    let listener: ((e: { matches: boolean }) => void) | undefined
    const spy = vi.spyOn(window, 'matchMedia').mockImplementation(
      () =>
        ({
          matches: true,
          addEventListener: (_: string, cb: typeof listener) => (listener = cb),
        }) as unknown as MediaQueryList,
    )
    const s = useThemeStore()
    s.init()
    expect(s.resolved).toBe('dark')
    listener!({ matches: false })
    expect(s.resolved).toBe('light')
    spy.mockRestore()
  })

  it('init is idempotent and still works when storage throws', async () => {
    const s = useThemeStore()
    s.init()
    s.init()
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    s.setMode('dark')
    await nextTick()
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    spy.mockRestore()
  })

  describe('style packs', () => {
    it('defaults to quiet and sets no data-style attribute', async () => {
      const s = useThemeStore()
      s.init()
      await nextTick()
      expect(s.style).toBe('quiet')
      expect(document.documentElement.hasAttribute('data-style')).toBe(false)
    })
    it.each(THEME_STYLES.filter((x) => x !== 'quiet'))('setStyle(%s) sets data-style on <html> and persists', async (style) => {
      const s = useThemeStore()
      s.init()
      s.setStyle(style)
      await nextTick()
      expect(document.documentElement.getAttribute('data-style')).toBe(style)
      expect(JSON.parse(localStorage.getItem(THEME_STORAGE_KEY)!).style).toBe(style)
    })
    it('returning to quiet removes the attribute', async () => {
      const s = useThemeStore()
      s.init()
      s.setStyle('raw')
      await nextTick()
      s.setStyle('quiet')
      await nextTick()
      expect(document.documentElement.hasAttribute('data-style')).toBe(false)
    })
    it('ignores unknown styles', () => {
      const s = useThemeStore()
      // @ts-expect-error invalid on purpose
      s.setStyle('neon')
      expect(s.style).toBe('quiet')
    })
    it('init restores a persisted style and ignores an invalid one', () => {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ style: 'terminal' }))
      const a = useThemeStore()
      a.init()
      expect(a.style).toBe('terminal')
      reload()
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ style: 'neon' }))
      const b = useThemeStore()
      b.init()
      expect(b.style).toBe('quiet')
    })
    it('data persisted before styles existed still loads on init', () => {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ mode: 'dark', accent: 'rose' }))
      const s = useThemeStore()
      s.init()
      expect([s.mode, s.accent, s.style]).toEqual(['dark', 'rose', 'quiet'])
    })
  })
  describe('corner shapes', () => {
    it('defaults to round and sets no data-corner attribute', async () => {
      const s = useThemeStore()
      s.init()
      await nextTick()
      expect(s.corner).toBe('round')
      expect(document.documentElement.hasAttribute('data-corner')).toBe(false)
    })
    it.each(THEME_CORNERS.filter((x) => x !== 'round'))('setCorner(%s) sets data-corner on <html> and persists', async (corner) => {
      const s = useThemeStore()
      s.init()
      s.setCorner(corner)
      await nextTick()
      expect(document.documentElement.getAttribute('data-corner')).toBe(corner)
      expect(JSON.parse(localStorage.getItem(THEME_STORAGE_KEY)!).corner).toBe(corner)
    })
    it('returning to round removes the attribute', async () => {
      const s = useThemeStore()
      s.init()
      s.setCorner('squircle')
      await nextTick()
      s.setCorner('round')
      await nextTick()
      expect(document.documentElement.hasAttribute('data-corner')).toBe(false)
    })
    it('is independent of the style pack and font', async () => {
      const s = useThemeStore()
      s.init()
      s.setStyle('workbench')
      s.setFont('serif')
      s.setCorner('squircle')
      await nextTick()
      s.setStyle('quiet')
      await nextTick()
      expect(document.documentElement.getAttribute('data-corner')).toBe('squircle')
      expect(document.documentElement.getAttribute('data-font')).toBe('serif')
    })
    it('ignores unknown corners', () => {
      const s = useThemeStore()
      // @ts-expect-error invalid on purpose
      s.setCorner('blob')
      expect(s.corner).toBe('round')
    })
    it('restores the saved corner in init, and ignores an invalid saved value', () => {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ corner: 'squircle' }))
      const s = useThemeStore()
      expect(s.corner).toBe('round')
      s.init()
      expect(s.corner).toBe('squircle')
      reload()
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ corner: 'blob' }))
      const t = useThemeStore()
      t.init()
      expect(t.corner).toBe('round')
    })
  })
  describe('surfaces', () => {
    it('defaults to solid and sets no data-surface attribute', async () => {
      const s = useThemeStore()
      s.init()
      await nextTick()
      expect(s.surface).toBe('solid')
      expect(document.documentElement.hasAttribute('data-surface')).toBe(false)
    })
    it.each(THEME_SURFACES.filter((x) => x !== 'solid'))('setSurface(%s) sets data-surface on <html> and persists', async (surface) => {
      const s = useThemeStore()
      s.init()
      s.setSurface(surface)
      await nextTick()
      expect(document.documentElement.getAttribute('data-surface')).toBe(surface)
      expect(JSON.parse(localStorage.getItem(THEME_STORAGE_KEY)!).surface).toBe(surface)
    })
    it('returning to solid removes the attribute', async () => {
      const s = useThemeStore()
      s.init()
      s.setSurface('glass')
      await nextTick()
      s.setSurface('solid')
      await nextTick()
      expect(document.documentElement.hasAttribute('data-surface')).toBe(false)
    })
    it('is independent of the style pack and corner shape', async () => {
      const s = useThemeStore()
      s.init()
      s.setSurface('glass')
      s.setCorner('squircle')
      s.setStyle('contrast')
      await nextTick()
      s.setStyle('quiet')
      s.setCorner('round')
      await nextTick()
      expect(document.documentElement.getAttribute('data-surface')).toBe('glass')
    })
    it('ignores unknown surfaces', () => {
      const s = useThemeStore()
      // @ts-expect-error invalid on purpose
      s.setSurface('frosted')
      expect(s.surface).toBe('solid')
    })
    it('restores the saved surface in init, and ignores an invalid saved value', () => {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ surface: 'glass' }))
      const s = useThemeStore()
      expect(s.surface).toBe('solid')
      s.init()
      expect(s.surface).toBe('glass')
      reload()
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ surface: 'frosted' }))
      const t = useThemeStore()
      t.init()
      expect(t.surface).toBe('solid')
    })
  })
  describe('font families', () => {
    it('defaults to default and sets no data-font attribute', async () => {
      const s = useThemeStore()
      s.init()
      await nextTick()
      expect(s.font).toBe('default')
      expect(document.documentElement.hasAttribute('data-font')).toBe(false)
    })
    it.each(THEME_FONTS.filter((x) => x !== 'default'))('setFont(%s) sets data-font on <html> and persists', async (font) => {
      const s = useThemeStore()
      s.init()
      s.setFont(font)
      await nextTick()
      expect(document.documentElement.getAttribute('data-font')).toBe(font)
      expect(JSON.parse(localStorage.getItem(THEME_STORAGE_KEY)!).font).toBe(font)
    })
    it('returning to default removes the attribute', async () => {
      const s = useThemeStore()
      s.init()
      s.setFont('serif')
      await nextTick()
      s.setFont('default')
      await nextTick()
      expect(document.documentElement.hasAttribute('data-font')).toBe(false)
    })
    it('is independent of the style pack and accent', async () => {
      const s = useThemeStore()
      s.init()
      s.setStyle('terminal')
      s.setFont('serif')
      await nextTick()
      expect(document.documentElement.getAttribute('data-style')).toBe('terminal')
      expect(document.documentElement.getAttribute('data-font')).toBe('serif')
      s.setStyle('quiet')
      await nextTick()
      expect(document.documentElement.getAttribute('data-font')).toBe('serif')
    })
    it('ignores unknown fonts', () => {
      const s = useThemeStore()
      // @ts-expect-error invalid on purpose
      s.setFont('comic')
      expect(s.font).toBe('default')
    })
    // Saved values are read in init(), so the first client render matches the server.
    const restored = () => {
      const s = useThemeStore()
      s.init()
      return s
    }
    it('restores a persisted font and ignores an invalid or non-string one', () => {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ font: 'slab' }))
      expect(restored().font).toBe('slab')
      reload()
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ font: 'comic' }))
      expect(restored().font).toBe('default')
      reload()
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ font: 7 }))
      expect(restored().font).toBe('default')
    })
    it('data persisted before fonts existed still loads', () => {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ mode: 'dark', accent: 'rose', style: 'raw' }))
      const s = restored()
      expect([s.mode, s.accent, s.style, s.font, s.palette, s.codeTheme]).toEqual(['dark', 'rose', 'raw', 'default', 'default', 'default'])
    })
  })
})

describe('useThemeStore palettes and code themes', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    for (const a of ['data-theme', 'data-palette', 'data-code-theme', 'data-font', 'data-corner', 'data-surface', 'data-style']) document.documentElement.removeAttribute(a)
  })

  it('applies data-palette and data-code-theme and removes them for the default', async () => {
    const s = useThemeStore()
    s.init()
    s.setPalette('harbor')
    s.setCodeTheme('midnight')
    await nextTick()
    expect(document.documentElement.getAttribute('data-palette')).toBe('harbor')
    expect(document.documentElement.getAttribute('data-code-theme')).toBe('midnight')
    s.setPalette('default')
    s.setCodeTheme('default')
    await nextTick()
    expect(document.documentElement.hasAttribute('data-palette')).toBe(false)
    expect(document.documentElement.hasAttribute('data-code-theme')).toBe(false)
  })

  it('a palette and an accent are exclusive: choosing one resets the other', () => {
    const s = useThemeStore()
    s.setAccent('rose')
    s.setPalette('graphite')
    expect([s.palette, s.accent]).toEqual(['graphite', 'default'])
    s.setAccent('emerald')
    expect([s.palette, s.accent]).toEqual(['default', 'emerald'])
    s.setPalette('default')
    expect(s.accent).toBe('emerald')
  })

  it.each([
    ['unknown palette', () => useThemeStore().setPalette('neon' as never), 'palette', 'default'],
    ['unknown code theme', () => useThemeStore().setCodeTheme('neon' as never), 'codeTheme', 'default'],
  ] as const)('ignores an %s', (_label, act, key, want) => {
    act()
    expect(useThemeStore()[key]).toBe(want)
  })

  it('restores palette and code theme in init, and a stored palette wins over a stored accent', () => {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ accent: 'rose', palette: 'saffron', codeTheme: 'dawn' }))
    const s = useThemeStore()
    expect(s.palette).toBe('default')
    s.init()
    expect([s.palette, s.accent, s.codeTheme]).toEqual(['saffron', 'default', 'dawn'])
  })

  it('persists every setting', async () => {
    const s = useThemeStore()
    s.init()
    s.setPalette('nocturne')
    s.setFont('serif')
    s.setCodeTheme('fjord')
    await nextTick()
    expect(JSON.parse(localStorage.getItem(THEME_STORAGE_KEY)!)).toMatchObject({ palette: 'nocturne', font: 'serif', codeTheme: 'fjord', accent: 'default' })
  })
})

describe('useThemeStore lifecycle and sources', () => {
  const root = document.documentElement
  const stored = () => JSON.parse(localStorage.getItem(THEME_STORAGE_KEY) ?? 'null')
  const storage = (key: string, value: unknown) => window.dispatchEvent(new StorageEvent('storage', { key, newValue: value === null ? null : JSON.stringify(value) }))

  beforeEach(() => {
    localStorage.clear()
    for (const a of root.getAttributeNames()) root.removeAttribute(a)
    setActivePinia(createPinia())
  })

  it('keeps applying and saving after the component that called init() unmounts', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const Layout = defineComponent({
      setup() {
        const theme = useThemeStore()
        onMounted(() => theme.init())
        return () => h('div')
      },
    })
    mount(Layout, { global: { plugins: [pinia] } }).unmount()
    const s = useThemeStore()
    s.setAccent('emerald')
    s.setMode('dark')
    await nextTick()
    expect(root.getAttribute('data-theme')).toBe('emerald')
    expect(root.classList.contains('dark')).toBe(true)
    expect(stored()).toMatchObject({ accent: 'emerald', mode: 'dark' })
  })

  it('takes over another tab\'s choices, so a later write does not drop them', async () => {
    const s = useThemeStore()
    s.init()
    storage(THEME_STORAGE_KEY, { mode: 'light', accent: 'emerald' })
    await nextTick()
    expect([s.mode, s.accent]).toEqual(['light', 'emerald'])
    expect(root.getAttribute('data-theme')).toBe('emerald')
    s.setFont('serif')
    await nextTick()
    expect(stored()).toMatchObject({ accent: 'emerald', font: 'serif' })
  })

  it.each([
    ['another key', 'other', { mode: 'dark' }],
    ['a cleared value', THEME_STORAGE_KEY, null],
    ['invalid values', THEME_STORAGE_KEY, { mode: 'neon', accent: 'zzz' }],
  ])('ignores a storage event with %s', (_name, key, value) => {
    const s = useThemeStore()
    s.init()
    storage(key, value)
    expect([s.mode, s.accent]).toEqual(['system', 'default'])
  })

  it('keeps the attributes and class the app wrote in its HTML when nothing is saved', async () => {
    root.setAttribute('data-theme', 'emerald')
    root.setAttribute('data-style', 'workbench')
    root.className = 'dark'
    const s = useThemeStore()
    s.init()
    await nextTick()
    expect([s.accent, s.style, s.mode]).toEqual(['emerald', 'workbench', 'dark'])
    expect(root.getAttribute('data-theme')).toBe('emerald')
    expect(root.classList.contains('dark')).toBe(true)
    expect(stored()).toBeNull()
  })

  it('does not read a dark class the boot script added as a saved choice', () => {
    root.className = 'dark'
    root.setAttribute('data-pd-boot-dark', '')
    const s = useThemeStore()
    s.init()
    expect(s.mode).toBe('system')
  })

  it('a saved value wins over the HTML attribute', () => {
    root.setAttribute('data-theme', 'emerald')
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ accent: 'default' }))
    const s = useThemeStore()
    s.init()
    expect(s.accent).toBe('default')
    expect(root.hasAttribute('data-theme')).toBe(false)
  })

  describe('init options', () => {
    it('applies product defaults when nothing is saved, without saving them', async () => {
      const s = useThemeStore()
      s.init({ defaults: { mode: 'dark', accent: 'rose', style: 'workbench' } })
      await nextTick()
      expect([s.mode, s.accent, s.style]).toEqual(['dark', 'rose', 'workbench'])
      expect(root.getAttribute('data-style')).toBe('workbench')
      expect(stored()).toBeNull()
    })
    it('a saved choice wins over a default, and invalid defaults are ignored', () => {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ style: 'quiet' }))
      const s = useThemeStore()
      s.init({ defaults: { style: 'raw', accent: 'zzz' as never } })
      expect([s.style, s.accent]).toEqual(['quiet', 'default'])
    })
    it.each([
      ['saved accent over default palette', { accent: 'rose' }, { palette: 'harbor' }, ['rose', 'default']],
      ['saved palette over default accent', { palette: 'harbor' }, { accent: 'rose' }, ['default', 'harbor']],
      ['palette over accent from one source', {}, { accent: 'rose', palette: 'harbor' }, ['default', 'harbor']],
    ] as const)('keeps accent and palette exclusive: %s', (_name, saved, defaults, want) => {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(saved))
      const s = useThemeStore()
      s.init({ defaults })
      expect([s.accent, s.palette]).toEqual(want)
    })
    it('reads, writes and syncs under storageKey', async () => {
      localStorage.setItem('kestrel-theme', JSON.stringify({ mode: 'dark' }))
      const s = useThemeStore()
      s.init({ storageKey: 'kestrel-theme' })
      expect(s.mode).toBe('dark')
      s.setFont('mono')
      await nextTick()
      expect(JSON.parse(localStorage.getItem('kestrel-theme')!)).toMatchObject({ font: 'mono' })
      expect(stored()).toBeNull()
      storage('kestrel-theme', { mode: 'light' })
      expect(s.mode).toBe('light')
    })
  })
})

describe('a dark class in the page', () => {
  it.each([
    { name: 'matching a dark system is not a choice', systemDark: true, mode: 'system' },
    { name: 'differing from a light system is kept', systemDark: false, mode: 'dark' },
  ])('$name', async ({ systemDark, mode }) => {
    const spy = vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: systemDark, addEventListener: () => {} } as unknown as MediaQueryList)
    document.documentElement.classList.add('dark')
    const s = useThemeStore()
    s.init()
    expect(s.mode).toBe(mode)
    expect(s.isDark).toBe(true)
    s.setAccent('emerald')
    await nextTick()
    expect(JSON.parse(localStorage.getItem(THEME_STORAGE_KEY)!).mode).toBe(mode)
    spy.mockRestore()
  })

  it.each([true, false])('is read the same way after the boot script (system dark: %s)', (systemDark) => {
    const spy = vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: systemDark, addEventListener: () => {} } as unknown as MediaQueryList)
    for (const authored of [false, true]) {
      reload()
      localStorage.clear()
      document.documentElement.classList.toggle('dark', authored)
      new Function(themeBootScript)()
      const booted = useThemeStore()
      booted.init()
      expect([booted.mode, booted.isDark]).toEqual([authored && !systemDark ? 'dark' : 'system', authored || systemDark])
    }
    spy.mockRestore()
  })
})

describe('two tabs', () => {
  // The stored form of v0.4.2: every setting, mode first.
  const fromV042 = { mode: 'dark', accent: 'rose', style: 'workbench', font: 'serif', corner: 'squircle', surface: 'glass', palette: 'default', codeTheme: 'midnight' }

  it('reads a value written by v0.4.2', () => {
    localStorage.setItem('pd-theme', JSON.stringify(fromV042))
    const s = useThemeStore()
    s.init()
    expect({ mode: s.mode, accent: s.accent, style: s.style, font: s.font, corner: s.corner, surface: s.surface, palette: s.palette, codeTheme: s.codeTheme }).toEqual(fromV042)
  })

  function tab() {
    const spy = vi.spyOn(window, 'addEventListener')
    setActivePinia(createPinia())
    const store = useThemeStore()
    store.init()
    const receive = spy.mock.calls.find(([type]) => type === 'storage')![1] as (e: StorageEvent) => void
    spy.mockRestore()
    return { store, receive: (value: string) => receive(new StorageEvent('storage', { key: THEME_STORAGE_KEY, newValue: value })) }
  }

  it.each([
    { name: 'a full value', value: JSON.stringify(fromV042) },
    { name: 'a partial value', value: JSON.stringify({ mode: 'dark' }) },
    { name: 'a value with a setting this version does not know', value: JSON.stringify({ ...fromV042, accent: 'future' }) },
  ])('takes $name from the other tab without writing it back', async ({ value }) => {
    const { store, receive } = tab()
    const write = vi.spyOn(Storage.prototype, 'setItem')
    receive(value)
    await nextTick()
    expect(store.mode).toBe('dark')
    expect(write).not.toHaveBeenCalled()
    write.mockRestore()
  })

  it('still writes a choice made after that, also one that returns to an earlier state', async () => {
    const { store, receive } = tab()
    store.setMode('light')
    await nextTick()
    receive(JSON.stringify({ mode: 'dark' }))
    await nextTick()
    store.setMode('light')
    await nextTick()
    expect(JSON.parse(localStorage.getItem(THEME_STORAGE_KEY)!).mode).toBe('light')
  })

  it('does not answer back when both tabs changed before hearing of each other', async () => {
    const a = tab()
    const b = tab()
    a.store.setMode('dark')
    await nextTick()
    const fromA = localStorage.getItem(THEME_STORAGE_KEY)!
    b.store.setAccent('rose')
    await nextTick()
    const fromB = localStorage.getItem(THEME_STORAGE_KEY)!
    const write = vi.spyOn(Storage.prototype, 'setItem')
    a.receive(fromB)
    b.receive(fromA)
    await nextTick()
    expect(write).not.toHaveBeenCalled()
    write.mockRestore()
  })
})

describe('theme store root', () => {
  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => {
    localStorage.clear()
    document.documentElement.className = ''
    document.documentElement.removeAttribute('data-style')
  })

  it('writes the theme to the given element and leaves <html> alone', async () => {
    const root = document.createElement('div')
    const theme = useThemeStore()
    theme.init({ root })
    theme.setMode('dark')
    theme.setStyle('workbench')
    await nextTick()
    expect(root.classList.contains('dark')).toBe(true)
    expect(root.getAttribute('data-style')).toBe('workbench')
    expect(document.documentElement.className).toBe('')
    expect(document.documentElement.hasAttribute('data-style')).toBe(false)
  })

  it('reads the start values from that element, not from <html>', () => {
    document.documentElement.setAttribute('data-style', 'raw')
    const root = document.createElement('div')
    root.setAttribute('data-style', 'terminal')
    const theme = useThemeStore()
    theme.init({ root })
    expect(theme.style).toBe('terminal')
  })

  it('uses <html> when no root is given', () => {
    const theme = useThemeStore()
    theme.init({ root: null, defaults: { style: 'raw' } })
    expect(document.documentElement.getAttribute('data-style')).toBe('raw')
  })
})
