import { defineStore } from 'pinia'
import { computed, getCurrentScope, onScopeDispose, ref, watch, type Ref } from 'vue'
import { CODE_THEMES, type CodeTheme } from '../lib/code-themes'
import { THEME_PALETTES, type ThemePalette } from '../lib/palettes'

export type ThemeMode = 'light' | 'dark' | 'system'
/** Accent presets shipped in `@perfect-design/ui/themes/<name>.css`. `default` is the core petrol theme; `indigo`, `violet` and `lime` are brand exceptions (see DESIGN.md section 7). */
export type ThemeAccent = 'default' | 'indigo' | 'emerald' | 'rose' | 'amber' | 'lime' | 'violet' | 'cyan'

export const THEME_ACCENTS: readonly ThemeAccent[] = ['default', 'indigo', 'emerald', 'rose', 'amber', 'lime', 'violet', 'cyan']
/**
 * Style packs shipped in `@perfect-design/ui/packs/<name>.css`, applied with `data-style`. `quiet` is the core look and
 * needs no CSS. Each pack is justified in DESIGN.md ("Style packs").
 */
export type ThemeStyle = 'quiet' | 'workbench' | 'tactile' | 'editorial' | 'raw' | 'contrast' | 'terminal'
export const THEME_STYLES: readonly ThemeStyle[] = ['quiet', 'workbench', 'tactile', 'editorial', 'raw', 'contrast', 'terminal']
/**
 * Font families shipped in `@perfect-design/ui/fonts.css`, applied with `data-font`. `default` is the core IBM Plex Sans
 * stack and needs no attribute. Every other family is a platform font stack, so no font file ships.
 */
export type ThemeFont = 'default' | 'system' | 'humanist' | 'geometric' | 'grotesque' | 'rounded' | 'serif' | 'slab' | 'mono'
export const THEME_FONTS: readonly ThemeFont[] = ['default', 'system', 'humanist', 'geometric', 'grotesque', 'rounded', 'serif', 'slab', 'mono']
/**
 * Corner shapes shipped in `@perfect-design/ui/corners.css`, applied with `data-corner`. `round` is the core look and
 * needs no attribute; `squircle` gives continuous corners in browsers that support `corner-shape`.
 */
export type ThemeCorner = 'round' | 'squircle'
export const THEME_CORNERS: readonly ThemeCorner[] = ['round', 'squircle']
/**
 * Surfaces shipped in `@perfect-design/ui/surfaces.css`, applied with `data-surface`. `solid` is the core look and needs
 * no attribute; `glass` is an opt-in exception that blurs the content behind floating layers (DESIGN.md section 7).
 */
export type ThemeSurface = 'solid' | 'glass'
export const THEME_SURFACES: readonly ThemeSurface[] = ['solid', 'glass']
/** Code colour themes (`@perfect-design/ui/code-themes.css`, `data-code-theme`); `default` follows the palette or the core tokens. */
export type ThemeCodeTheme = 'default' | CodeTheme
export const THEME_CODE_THEMES: readonly ThemeCodeTheme[] = ['default', ...CODE_THEMES]
export const THEME_STORAGE_KEY = 'pd-theme'

/** Every setting that maps to one attribute on <html>; the first value of each list is the default and removes the attribute. */
const ATTRIBUTE_SETTINGS = {
  accent: { attr: 'data-theme', values: THEME_ACCENTS },
  style: { attr: 'data-style', values: THEME_STYLES },
  font: { attr: 'data-font', values: THEME_FONTS },
  corner: { attr: 'data-corner', values: THEME_CORNERS },
  surface: { attr: 'data-surface', values: THEME_SURFACES },
  palette: { attr: 'data-palette', values: THEME_PALETTES },
  codeTheme: { attr: 'data-code-theme', values: THEME_CODE_THEMES },
} as const
type SettingName = keyof typeof ATTRIBUTE_SETTINGS
/** Attribute names and accepted values, for code that applies the theme outside Pinia (the boot script). */
export const THEME_ATTRIBUTES: Readonly<Record<SettingName, { attr: string; values: readonly string[] }>> = ATTRIBUTE_SETTINGS

function isMode(v: unknown): v is ThemeMode {
  return v === 'light' || v === 'dark' || v === 'system'
}
const isValue = (name: SettingName, v: unknown): boolean => typeof v === 'string' && (ATTRIBUTE_SETTINGS[name].values as readonly string[]).includes(v)

/** A product's own starting look: what a visitor with nothing saved sees. */
export interface ThemeDefaults {
  mode?: ThemeMode
  accent?: ThemeAccent
  style?: ThemeStyle
  font?: ThemeFont
  corner?: ThemeCorner
  surface?: ThemeSurface
  palette?: ThemePalette
  codeTheme?: ThemeCodeTheme
}

export interface ThemeInitOptions {
  /** Used for each setting with nothing saved. */
  defaults?: ThemeDefaults
  /** localStorage key, for apps that share an origin. Defaults to `pd-theme`. */
  storageKey?: string
  /** Element that gets the `dark` class and the data attributes, and is read for start values. Defaults to <html>; set it for an embedded widget. */
  root?: HTMLElement | null
}

/** Set by the boot script on <html> when it added `class="dark"` itself, so `init()` does not read the class as a choice. */
export const THEME_BOOT_DARK_ATTRIBUTE = 'data-pd-boot-dark'

function parsePersisted(raw: string | null): Record<string, unknown> {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {} // corrupt JSON
  }
}

function readPersisted(key: string): Record<string, unknown> {
  try {
    return parsePersisted(typeof localStorage === 'undefined' ? null : localStorage.getItem(key))
  } catch {
    return {} // storage blocked
  }
}

const prefersDark = (): boolean => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches

/** What the app wrote on <html>, or on its own root element, in its markup. */
function readDocument(root: HTMLElement | undefined): Record<string, unknown> {
  if (!root) return {}
  const out: Record<string, unknown> = {}
  for (const [name, { attr }] of Object.entries(ATTRIBUTE_SETTINGS)) out[name] = root.getAttribute(attr)
  // A class that only repeats the system preference is not a choice: adopting it would pin the visitor to dark.
  if (root.classList.contains('dark') && !root.hasAttribute(THEME_BOOT_DARK_ATTRIBUTE) && !prefersDark()) out.mode = 'dark'
  return out
}

/**
 * Theme state: colour mode (light/dark/system), accent preset, palette, style pack, font family, corner shape, surface and code theme. Persists to
 * localStorage (read in `init()`, not at creation, so SSR and hydration agree) and applies `class="dark"` and one data
 * attribute per setting to <html>. A palette and an accent both set the primary colour, so choosing one resets the other.
 * Call `init()` once at app start; with server rendering call it after `app.mount()`, or a saved choice causes a hydration
 * mismatch. Each setting comes from the first source that has it: the saved choice, then
 * `init({ defaults })`, then the attribute or `dark` class already on <html>
 * (a `dark` class that only repeats a dark system preference leaves the mode at `system`). Changes made in another tab are applied.
 */
export const useThemeStore = defineStore('pd-theme', () => {
  // Defaults until init(): reading storage at creation makes the first client render differ from the server HTML.
  const mode = ref<ThemeMode>('system')
  const accent = ref<ThemeAccent>('default')
  const style = ref<ThemeStyle>('quiet')
  const font = ref<ThemeFont>('default')
  const corner = ref<ThemeCorner>('round')
  const surface = ref<ThemeSurface>('solid')
  const palette = ref<ThemePalette>('default')
  const codeTheme = ref<ThemeCodeTheme>('default')
  const settings: Record<SettingName, Ref<string>> = { accent, style, font, corner, surface, palette, codeTheme }
  const systemDark = ref(false)

  const resolved = computed<'light' | 'dark'>(() => (mode.value === 'system' ? (systemDark.value ? 'dark' : 'light') : mode.value))
  const isDark = computed(() => resolved.value === 'dark')

  let target: HTMLElement | null | undefined
  const rootElement = () => target ?? (typeof document === 'undefined' ? undefined : document.documentElement)

  function apply() {
    const root = rootElement()
    if (!root) return
    root.classList.toggle('dark', isDark.value)
    for (const name of Object.keys(ATTRIBUTE_SETTINGS) as SettingName[]) {
      const { attr, values } = ATTRIBUTE_SETTINGS[name]
      const value = settings[name].value
      if (value === values[0]) root.removeAttribute(attr)
      else root.setAttribute(attr, value)
    }
  }

  let storageKey = THEME_STORAGE_KEY
  const serialize = () => JSON.stringify({ mode: mode.value, ...Object.fromEntries((Object.keys(settings) as SettingName[]).map((name) => [name, settings[name].value])) })
  // State already in storage. State taken from another tab is not written back, so two tabs cannot keep answering each other.
  let synced: string | undefined
  function persist() {
    const state = serialize()
    if (state === synced) return
    try {
      localStorage.setItem(storageKey, state)
      synced = state
    } catch {
      /* storage unavailable: theme still applies for this session */
    }
  }

  const setter =
    <T extends string>(name: SettingName) =>
    (next: T) => {
      if (isValue(name, next)) settings[name].value = next
    }

  function setMode(next: ThemeMode) {
    if (!isMode(next)) return
    mode.value = next
  }
  const setStyle = setter<ThemeStyle>('style')
  const setFont = setter<ThemeFont>('font')
  const setCorner = setter<ThemeCorner>('corner')
  const setSurface = setter<ThemeSurface>('surface')
  const setCodeTheme = setter<ThemeCodeTheme>('codeTheme')
  function setAccent(next: ThemeAccent) {
    if (!isValue('accent', next)) return
    accent.value = next
    if (next !== 'default') palette.value = 'default'
  }
  function setPalette(next: ThemePalette) {
    if (!isValue('palette', next)) return
    palette.value = next
    if (next !== 'default') accent.value = 'default'
  }
  /** light → dark → system → light */
  function cycleMode() {
    mode.value = mode.value === 'light' ? 'dark' : mode.value === 'dark' ? 'system' : 'light'
  }
  function toggle() {
    mode.value = isDark.value ? 'light' : 'dark'
  }

  /** Copy the valid values of one source into the refs. A palette and an accent exclude each other; within a source the palette wins, as in CSS. */
  function adopt(source: Record<string, unknown>) {
    if (isMode(source.mode)) mode.value = source.mode
    for (const name of Object.keys(settings) as SettingName[]) {
      const value = source[name]
      if (!isValue(name, value)) continue
      settings[name].value = value as string
      if (value === 'default') continue
      if (name === 'accent') palette.value = 'default'
      else if (name === 'palette') accent.value = 'default'
    }
  }

  // The store's own scope: a watcher created inside the component that calls init() would stop when it unmounts.
  const scope = getCurrentScope()!
  let started = false
  function init(options: ThemeInitOptions = {}) {
    if (started) return
    started = true
    storageKey = options.storageKey || THEME_STORAGE_KEY
    target = options.root
    adopt(readDocument(rootElement()))
    adopt({ ...options.defaults })
    adopt(readPersisted(storageKey))
    scope.run(() => {
      if (typeof window !== 'undefined') {
        if (window.matchMedia) {
          const mq = window.matchMedia('(prefers-color-scheme: dark)')
          systemDark.value = mq.matches
          mq.addEventListener?.('change', (e) => (systemDark.value = e.matches))
        }
        const onStorage = (e: StorageEvent) => {
          if (e.key !== storageKey || e.newValue === null) return
          adopt(parsePersisted(e.newValue))
          synced = serialize()
        }
        window.addEventListener('storage', onStorage)
        onScopeDispose(() => window.removeEventListener('storage', onStorage))
      }
      watch([mode, accent, style, font, corner, surface, palette, codeTheme, systemDark], () => {
        apply()
        persist()
      })
    })
    apply()
  }

  return { mode, accent, style, font, corner, surface, palette, codeTheme, systemDark, resolved, isDark, setMode, setAccent, setStyle, setFont, setCorner, setSurface, setPalette, setCodeTheme, cycleMode, toggle, init }
})
