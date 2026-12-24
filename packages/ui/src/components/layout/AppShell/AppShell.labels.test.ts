import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import ConfigProvider from '../ConfigProvider/ConfigProvider.vue'
import ResizableHandle from '../ResizablePanels/ResizableHandle.vue'
import ResizablePanel from '../ResizablePanels/ResizablePanel.vue'
import ResizablePanels from '../ResizablePanels/ResizablePanels.vue'
import AppShell from './AppShell.vue'

const labels = { 'appShell.sidebar': 'Leiste', 'appShell.sidebarEnd': 'Zweite Leiste', 'appShell.skipLink': 'Zum Inhalt', 'resizableHandle.label': 'Größe ändern' }
const shell = (props: Record<string, unknown>) => h(AppShell, { layout: 'dual-sidebar', skipLink: true, ...props }, { sidebar: () => 'a', 'sidebar-end': () => 'b' })
const names = (html: Element) => [...html.querySelectorAll('[data-slot="app-shell-sidebar"]')].map((n) => n.getAttribute('aria-label'))

describe('AppShell labels', () => {
  it('reads a ConfigProvider', () => {
    const w = mount({ render: () => h(ConfigProvider, { labels }, () => shell({})) })
    expect(names(w.element)).toEqual(['Leiste', 'Zweite Leiste'])
    expect(w.find('[data-slot="app-shell-skip-link"]').text()).toBe('Zum Inhalt')
  })
  it('lets props win over the provider', () => {
    const w = mount({ render: () => h(ConfigProvider, { labels }, () => shell({ sidebarLabel: 'Nav', skipLinkLabel: 'Skip' })) })
    expect(names(w.element)[0]).toBe('Nav')
    expect(w.find('[data-slot="app-shell-skip-link"]').text()).toBe('Skip')
  })
})

describe('ResizableHandle label', () => {
  it('reads a ConfigProvider', () => {
    const w = mount({
      render: () => h(ConfigProvider, { labels }, () => h(ResizablePanels, null, () => [h(ResizablePanel), h(ResizableHandle), h(ResizablePanel)])),
    })
    expect(w.find('[data-slot="resizable-handle"]').attributes('aria-label')).toBe('Größe ändern')
  })
})
