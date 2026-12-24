import type { ComponentDoc } from '../../../docs-types'

const doc: ComponentDoc = {
  name: 'ThemeSettings',
  group: 'navigation',
  subgroup: 'Theme',
  summary: 'One settings panel that composes the theme pickers for the axes an app offers.',
  description:
    'Stacks `ThemeToggle` (segmented), `AccentPicker`, `PalettePicker`, `StylePicker`, `FontPicker`, `CornerPicker`, `SurfacePicker` and `CodeThemePicker`, each under its name, and reads and writes `useThemeStore()`. Use it on a settings page or in a Sheet or Popover when an app offers several axes. For one setting, use that picker or `ThemeToggle` alone. Import the CSS file of every axis you offer, and call `useThemeStore().init()` at app start.',
  status: 'stable',
  props: [
    { name: 'axes', type: "Array<'mode' | 'accent' | 'palette' | 'style' | 'font' | 'corner' | 'surface' | 'codeTheme'>", default: 'every axis', description: 'Settings to show, in order. Unknown names and repeats are ignored. Offer only the axes whose CSS the app imports.' },
    { name: 'labels', type: 'object', description: 'Replaces the panel name (`label`) and the axis names (`mode`, `accent`, `palette`, `style`, `font`, `corner`, `surface`, `codeTheme`). A `ConfigProvider` sets the same text as `themeSettings.<key>`. Option names come from each picker\'s own keys, for example `stylePicker.raw`.' },
    { name: 'class', type: 'string | object | array', description: 'Merged last.' },
  ],
  examples: [
    { title: 'Every axis', code: `<ThemeSettings class="max-w-md" />` },
    { title: 'Only what the app offers', description: 'An app that imports the style packs and fonts.', code: `<ThemeSettings :axes="['mode', 'style', 'font']" />` },
    { title: 'Translated', script: "const labels = { label: 'Darstellung', mode: 'Farbmodus', accent: 'Akzentfarbe' }", code: `<ThemeSettings :axes="['mode', 'accent']" :labels="labels" />`, state: () => ({ labels: { label: 'Darstellung', mode: 'Farbmodus', accent: 'Akzentfarbe' } }) },
  ],
  a11y: [
    'The panel is a `role="group"` named "Theme settings". Each setting is a named radio group with its own roving tab stop, so Tab moves between settings and arrow keys within one.',
    'The visible name above each group is hidden from assistive tech, because the radio group already has the same name.',
    'The options wrap, so the panel reflows at 320px.',
  ],
  requires: ['Throws a ContractError when `axes` holds no known name.', 'Requires an active Pinia, like the pickers it composes.'],
  related: ['ThemeToggle', 'AccentPicker', 'PalettePicker', 'StylePicker', 'FontPicker', 'CornerPicker', 'SurfacePicker', 'CodeThemePicker'],
  llmNotes: [
    'Use `ThemeSettings` instead of assembling the pickers by hand, and pass `axes` with only the settings the app supports.',
    'Call `useThemeStore().init()` once at app start; pass `init({ root })` when a widget must not restyle its host page.',
    'Palette and accent exclude each other: choosing one resets the other.',
  ],
  replaces: ['hand-built appearance settings panels'],
}

export default doc
