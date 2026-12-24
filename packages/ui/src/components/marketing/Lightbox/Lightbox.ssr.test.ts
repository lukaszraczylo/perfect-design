import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h, nextTick, type App } from 'vue'
import { renderToString } from 'vue/server-renderer'
import Lightbox from './Lightbox.vue'

let app: App | undefined
afterEach(() => {
  app?.unmount()
  app = undefined
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('Lightbox server rendering', () => {
  const root = () => createSSRApp({ render: () => h(Lightbox, { open: true, images: [{ src: '/a.jpg', alt: 'Sample image' }] }) })

  it('renders nothing into the teleport on the server and hydrates without a mismatch', async () => {
    const context: { teleports?: Record<string, string> } = {}
    vi.stubGlobal('document', undefined)
    const html = await renderToString(root(), context)
    vi.unstubAllGlobals()
    expect(context.teleports?.body).toBeUndefined()

    const host = document.body.appendChild(document.createElement('div'))
    host.innerHTML = html
    const warn = vi.spyOn(console, 'warn')
    const error = vi.spyOn(console, 'error')
    app = root()
    app.mount(host)
    await nextTick()
    await nextTick()
    const logged = [...warn.mock.calls, ...error.mock.calls].map((c) => c.map(String).join(' ')).filter((m) => /hydrat|mismatch/i.test(m))
    expect(logged).toEqual([])
    expect(document.body.querySelectorAll('[data-slot="lightbox"]')).toHaveLength(1)
    expect(document.activeElement?.getAttribute('data-slot')).toBe('lightbox-close')
  })
})
