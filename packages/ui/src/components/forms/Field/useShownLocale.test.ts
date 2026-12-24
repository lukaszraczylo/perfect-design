import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createSSRApp, h, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import DatePicker from '../DatePicker/DatePicker.vue'
import StatCounter from '../../marketing/StatCounter/StatCounter.vue'

const resolved = Intl.DateTimeFormat.prototype.resolvedOptions
const browser = (locale: string) =>
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(function (this: Intl.DateTimeFormat) {
    return { ...resolved.call(this), locale }
  })

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

const CASES: [string, Component, Record<string, unknown>, string, string][] = [
  ['DatePicker', DatePicker, { modelValue: new Date(2026, 4, 5), 'aria-label': 'Day' }, 'May 5, 2026', '05.05.2026'],
  ['StatCounter', StatCounter, { value: 1234.5, decimals: 1 }, '1,234.5', '1.234,5'],
]

describe.each(CASES)('%s without a locale', (_name, component, props, server, local) => {
  it('shows the browser locale on the first client render', () => {
    browser('de-DE')
    const w = mount(component, { props, attachTo: document.body })
    expect(w.text()).toContain(local)
    w.unmount()
  })

  it('hydrates the server text without a mismatch, then shows the browser locale', async () => {
    browser('de-DE')
    const app = () => createSSRApp({ render: () => h(component, props) })
    vi.stubGlobal('window', undefined)
    const html = await renderToString(app())
    vi.unstubAllGlobals()
    expect(html).toContain(server)

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const host = document.body.appendChild(document.createElement('div'))
    host.innerHTML = html
    const client = app()
    client.mount(host)
    expect([...warn.mock.calls, ...error.mock.calls].join()).not.toMatch(/ydration/)
    await flushPromises()
    expect(host.textContent).toContain(local)
    client.unmount()
  })
})
