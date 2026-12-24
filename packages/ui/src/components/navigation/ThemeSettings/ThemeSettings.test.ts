import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { configureStrictMode } from '../../../lib/contract'
import { useThemeStore } from '../../../stores/theme'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import ThemeSettings from './ThemeSettings.vue'

let pinia: Pinia
let wrapper: VueWrapper | undefined
beforeEach(() => setActivePinia((pinia = createPinia())))
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  configureStrictMode('off')
  document.body.innerHTML = ''
  localStorage.clear()
})
const render = (props: Record<string, unknown> = {}) => (wrapper = mount(ThemeSettings, { props, global: { plugins: [pinia] }, attachTo: document.body }) as VueWrapper)
const axes = (w: VueWrapper) => w.findAll('[data-slot=theme-settings-axis]').map((a) => a.attributes('data-axis'))
const groups = (w: VueWrapper) => w.findAll('[role=radiogroup]').map((g) => g.attributes('aria-label'))

describe('ThemeSettings', () => {
  it('offers every axis, each with a visible and an accessible name', () => {
    const w = render()
    expect(axes(w)).toEqual(['mode', 'accent', 'palette', 'style', 'font', 'corner', 'surface', 'codeTheme'])
    expect(w.attributes('role')).toBe('group')
    expect(w.attributes('aria-label')).toBe('Theme settings')
    expect(groups(w)).toEqual(['Colour mode', 'Accent colour', 'Palette', 'Style', 'Font', 'Corner shape', 'Surface', 'Code theme'])
    expect(w.findAll('[data-slot=theme-settings-name]').map((n) => n.text())).toEqual(groups(w))
  })

  it('keeps the given order, drops unknown names and repeats', () => {
    expect(axes(render({ axes: ['font', 'nope', 'mode', 'font'] }))).toEqual(['font', 'mode'])
  })

  it('writes the choice to the theme store', async () => {
    const w = render({ axes: ['style'] })
    await w.find('[data-style-option=workbench]').trigger('click')
    expect(useThemeStore().style).toBe('workbench')
  })

  it('takes names from the provider, and the labels prop wins', () => {
    wrapper = mount(ConfigProvider, {
      props: { labels: { 'themeSettings.label': 'Darstellung', 'themeSettings.font': 'Schrift', 'themeSettings.style': 'Stil' } },
      slots: { default: () => h(ThemeSettings, { axes: ['font', 'style'], labels: { style: 'Look' } }) },
      global: { plugins: [pinia] },
    }) as VueWrapper
    expect(wrapper.find('[data-slot=theme-settings]').attributes('aria-label')).toBe('Darstellung')
    expect(groups(wrapper)).toEqual(['Schrift', 'Look'])
  })

  it('merges class and passes attributes through', () => {
    const w = render({ class: 'gap-8', 'data-test': 'x', axes: ['mode'] })
    expect(w.classes()).toContain('gap-8')
    expect(w.classes()).not.toContain('gap-4')
    expect(w.attributes('data-test')).toBe('x')
  })

  it('requires a known axis', async () => {
    configureStrictMode('throw')
    const errors: unknown[] = []
    wrapper = mount(ThemeSettings, { props: { axes: [] }, global: { plugins: [pinia], config: { errorHandler: (e: unknown) => errors.push(e) } } }) as VueWrapper
    await nextTick()
    expect(String(errors[0])).toContain('requires at least one known axis')
  })
})
