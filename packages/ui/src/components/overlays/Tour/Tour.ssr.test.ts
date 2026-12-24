import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h, nextTick } from 'vue'
import { renderToString, type SSRContext } from 'vue/server-renderer'
import Tour from './Tour.vue'

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('an open tour rendered on the server', () => {
  const app = () => createSSRApp({ render: () => h(Tour, { steps: [{ target: null, title: 'One' }], defaultOpen: true }) })

  it('teleports nothing on the server and opens after hydration', async () => {
    const context: SSRContext = {}
    const html = await renderToString(app(), context)
    expect(context.teleports).toBeUndefined()
    const root = document.createElement('div')
    root.innerHTML = html
    document.body.append(root)
    const warn = vi.spyOn(console, 'warn')
    const error = vi.spyOn(console, 'error')
    const client = app()
    client.mount(root)
    await nextTick()
    await nextTick()
    expect([...warn.mock.calls, ...error.mock.calls]).toEqual([])
    expect(document.body.querySelector('[data-slot="tour-card"]')).not.toBeNull()
    client.unmount()
  })
})
