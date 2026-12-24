// Behaviour shared by the seven theme pickers and the segmented ThemeToggle: modifiers, v-model and translation.
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, type Component } from 'vue'
import { useThemeStore } from '../../../stores/theme'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import AccentPicker from '../AccentPicker/AccentPicker.vue'
import CodeThemePicker from '../CodeThemePicker/CodeThemePicker.vue'
import CornerPicker from '../CornerPicker/CornerPicker.vue'
import FontPicker from '../FontPicker/FontPicker.vue'
import PalettePicker from '../PalettePicker/PalettePicker.vue'
import SurfacePicker from '../SurfacePicker/SurfacePicker.vue'
import ThemeToggle from '../ThemeToggle/ThemeToggle.vue'
import StylePicker from './StylePicker.vue'

type Setting = 'accent' | 'codeTheme' | 'corner' | 'font' | 'palette' | 'surface' | 'style' | 'mode'
interface Case {
  name: string
  component: Component
  key: string
  setting: Setting
  props: Record<string, unknown>
  /** Initial store value, then the second option's value. */
  values: [string, string]
  groupKey: string
  option: string
  optionText: string
}
const cases: Case[] = [
  { name: 'AccentPicker', component: AccentPicker, key: 'accentPicker', setting: 'accent', props: {}, values: ['default', 'indigo'], groupKey: 'label', option: 'indigo', optionText: 'Indigo' },
  { name: 'CodeThemePicker', component: CodeThemePicker, key: 'codeThemePicker', setting: 'codeTheme', props: {}, values: ['default', 'midnight'], groupKey: 'label', option: 'default', optionText: 'Follow palette' },
  { name: 'CornerPicker', component: CornerPicker, key: 'cornerPicker', setting: 'corner', props: {}, values: ['round', 'squircle'], groupKey: 'label', option: 'squircle', optionText: 'Squircle' },
  { name: 'FontPicker', component: FontPicker, key: 'fontPicker', setting: 'font', props: {}, values: ['default', 'system'], groupKey: 'label', option: 'default', optionText: 'Plex' },
  { name: 'PalettePicker', component: PalettePicker, key: 'palettePicker', setting: 'palette', props: {}, values: ['default', 'graphite'], groupKey: 'label', option: 'default', optionText: 'Default' },
  { name: 'StylePicker', component: StylePicker, key: 'stylePicker', setting: 'style', props: {}, values: ['quiet', 'workbench'], groupKey: 'label', option: 'workbench', optionText: 'Workbench' },
  { name: 'SurfacePicker', component: SurfacePicker, key: 'surfacePicker', setting: 'surface', props: {}, values: ['solid', 'glass'], groupKey: 'label', option: 'glass', optionText: 'Glass' },
  { name: 'ThemeToggle', component: ThemeToggle, key: 'themeToggle', setting: 'mode', props: { variant: 'segmented' }, values: ['system', 'dark'], groupKey: 'groupLabel', option: 'dark', optionText: 'Dark' },
]

let pinia: Pinia
let wrapper: VueWrapper | undefined
beforeEach(() => {
  localStorage.clear()
  setActivePinia((pinia = createPinia()))
})
afterEach(() => wrapper?.unmount())

const make = (c: Case, props: Record<string, unknown> = {}, labels?: Record<string, string>) => {
  const all = { ...c.props, ...props }
  const root = labels ? defineComponent({ render: () => h(ConfigProvider, { labels }, () => h(c.component, all)) }) : c.component
  return (wrapper = mount(root, { props: labels ? {} : all, global: { plugins: [pinia] }, attachTo: document.body }))
}
const radios = (w: VueWrapper) => w.findAll('[role="radio"]')
const checked = (w: VueWrapper) => radios(w).map((r) => r.attributes('aria-checked'))
const textOf = (w: VueWrapper, index: number) => radios(w)[index].attributes('aria-label') ?? radios(w)[index].text()

describe.each(cases)('$name', (c) => {
  it.each(['altKey', 'ctrlKey', 'metaKey'])('leaves an arrow with %s to the browser', async (modifier) => {
    const store = useThemeStore()
    const before = store[c.setting]
    const w = make(c)
    const event = new KeyboardEvent('keydown', { key: 'ArrowLeft', [modifier]: true, bubbles: true, cancelable: true })
    radios(w)[0].element.dispatchEvent(event)
    await nextTick()
    expect(event.defaultPrevented).toBe(false)
    expect(store[c.setting]).toBe(before)
  })

  it('with v-model shows the model, emits the choice and leaves the store alone', async () => {
    const store = useThemeStore()
    const [first, second] = c.values
    // ThemeToggle orders its radios light, dark, system.
    const index = c.name === 'ThemeToggle' ? 1 : 1
    const w = make(c, { modelValue: second })
    expect(checked(w)[index]).toBe('true')
    await radios(w)[0].trigger('click')
    expect(w.emitted('update:modelValue')).toHaveLength(1)
    expect(store[c.setting]).toBe(first)
    expect(checked(w)[index]).toBe('true')
  })

  it('without v-model writes the store and still emits', async () => {
    const store = useThemeStore()
    const w = make(c)
    await radios(w)[1].trigger('click')
    expect(store[c.setting]).toBe(c.values[1])
    expect(w.emitted('update:modelValue')).toEqual([[c.values[1]]])
  })

  it('takes the group name and option names from labels', () => {
    const w = make(c, { labels: { [c.groupKey]: 'Gruppe', [c.option]: 'Wahl' } })
    expect(w.find('[role="radiogroup"]').attributes('aria-label')).toBe('Gruppe')
    expect(radios(w).map((_, i) => textOf(w, i)).join('|')).toContain('Wahl')
    expect(radios(w).map((_, i) => textOf(w, i)).join('|')).not.toContain(c.optionText)
  })

  it('takes them from a ConfigProvider too', () => {
    const w = make(c, {}, { [`${c.key}.${c.groupKey}`]: 'Gruppe', [`${c.key}.${c.option}`]: 'Wahl' })
    expect(w.find('[role="radiogroup"]').attributes('aria-label')).toBe('Gruppe')
    expect(w.text() + w.html()).toContain('Wahl')
  })
})

describe('AccentPicker with a palette active', () => {
  const picker = cases[0]
  it('checks nothing, and any choice (Default too) drops the palette', async () => {
    const store = useThemeStore()
    store.setPalette('harbor')
    const w = make(picker)
    expect(checked(w)).not.toContain('true')
    expect(radios(w)[0].attributes('tabindex')).toBe('0')
    await radios(w)[0].trigger('click')
    expect([store.palette, store.accent]).toEqual(['default', 'default'])
    expect(checked(w)[0]).toBe('true')
  })
})

describe('CodeThemePicker modes', () => {
  it('translates the mode after each theme name', () => {
    const w = make(cases[1], { labels: { dark: 'dunkel' } })
    expect(w.text()).toContain('Midnight (dunkel)')
  })
})

describe('ThemeToggle text and v-model', () => {
  const toggle = (props: Record<string, unknown>) => make({ ...cases[7], props: {} }, props)

  it('translates the announcement of the icon button', () => {
    const w = toggle({ labels: { light: 'Hell', system: 'System', announce: 'Thema: {mode}. Weiter: {nextName}.' }, modelValue: 'system' })
    expect(w.attributes('aria-label')).toBe('Thema: System. Weiter: Hell.')
  })
  it('keeps the English announcement', () => {
    expect(toggle({ modelValue: 'light' }).attributes('aria-label')).toBe('Theme: Light. Switch to dark.')
  })
  it('cycles a bound model without touching the store', async () => {
    const w = toggle({ modelValue: 'light' })
    await w.trigger('click')
    expect(w.emitted('update:modelValue')).toEqual([['dark']])
    expect(useThemeStore().mode).toBe('system')
    expect(w.attributes('data-mode')).toBe('light')
  })
  it('the switch follows and flips a bound model', async () => {
    const w = toggle({ variant: 'switch', modelValue: 'dark', labels: { switchLabel: 'Dunkel' } })
    expect([w.attributes('aria-checked'), w.attributes('aria-label')]).toEqual(['true', 'Dunkel'])
    await w.trigger('click')
    expect(w.emitted('update:modelValue')).toEqual([['light']])
    expect(useThemeStore().mode).toBe('system')
  })
})
