import { THEME_ATTRIBUTES, THEME_BOOT_DARK_ATTRIBUTE, THEME_STORAGE_KEY, type ThemeInitOptions } from './theme'

const attributes = Object.entries(THEME_ATTRIBUTES).map(([key, { attr, values }]) => [key, attr, values] as const)

/** JSON that cannot close the surrounding <script> element. */
const literal = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c')

/**
 * Inline script for `<head>` that applies the colour mode, accent, palette, style pack, font family, corner shape, surface
 * and code theme before first paint, so a returning visitor never sees the default look flash before
 * `useThemeStore().init()` runs. Pass it the same options as `init()`. It accepts only the values the store accepts, and a
 * setting with nothing saved and no default leaves the HTML as written. It only writes to <html>: skip it when `init()`
 * gets a `root`.
 *
 * @example
 * html.replace('</head>', `<script>${createThemeBootScript({ defaults: { style: 'workbench' } })}</script></head>`)
 */
export function createThemeBootScript(options: Omit<ThemeInitOptions, 'root'> = {}): string {
  const key = literal(options.storageKey || THEME_STORAGE_KEY)
  return `(function(){try{var r=document.documentElement,A=${literal(attributes)},D=${literal(options.defaults ?? {})},M=${literal(THEME_BOOT_DARK_ATTRIBUTE)},s={},v={},m;try{s=JSON.parse(localStorage.getItem(${key})||'{}')||{}}catch(e){}[D,s].forEach(function(o){if(o.mode==='light'||o.mode==='dark'||o.mode==='system')m=o.mode;A.forEach(function(a){var x=o[a[0]];if(a[2].indexOf(x)<0)return;v[a[0]]=x;if(x!=='default'){if(a[0]==='accent')v.palette='default';if(a[0]==='palette')v.accent='default'}})});var had=r.classList.contains('dark')&&!r.hasAttribute(M);if(m||!had){var d=m==='dark'||(m!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);r.classList.toggle('dark',d);if(d&&!had&&m!=='dark')r.setAttribute(M,'');else r.removeAttribute(M)}A.forEach(function(a){var x=v[a[0]];if(x===undefined)return;if(x===a[2][0])r.removeAttribute(a[1]);else r.setAttribute(a[1],x)})}catch(e){}})()`
}

/** The boot script with no product defaults and the `pd-theme` key. */
export const themeBootScript = createThemeBootScript()
