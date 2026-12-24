import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import DatePicker from '../DatePicker/DatePicker.vue'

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

const props = { modelValue: new Date(2026, 4, 5), 'aria-label': 'Day' }
const server = 'May 5, 2026'
const local = '05.05.2026'

describe('DatePicker without a locale', () => {
  it('shows the browser locale on the first client render', () => {
    browser('de-DE')
    const w = mount(DatePicker, { props, attachTo: document.body })
    expect(w.text()).toContain(local)
    w.unmount()
  })

  it('hydrates the server text without a mismatch, then shows the browser locale', async () => {
    browser('de-DE')
    const app = () => createSSRApp({ render: () => h(DatePicker, props) })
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
