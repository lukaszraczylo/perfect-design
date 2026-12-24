import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import Textarea from './Textarea.vue'

const size = (values: { scrollHeight: number; offsetHeight: number; clientHeight: number }) => {
  for (const [key, value] of Object.entries(values)) Object.defineProperty(HTMLTextAreaElement.prototype, key, { configurable: true, get: () => value })
}
afterEach(() => {
  for (const key of ['scrollHeight', 'offsetHeight', 'clientHeight']) Reflect.deleteProperty(HTMLTextAreaElement.prototype, key)
  vi.unstubAllGlobals()
})

describe('Textarea autosize', () => {
  it('adds the border to the content height', async () => {
    size({ scrollHeight: 124, offsetHeight: 64, clientHeight: 62 })
    const w = mount(Textarea, { props: { autosize: true }, attrs: { 'aria-label': 'A' } })
    await nextTick()
    expect(w.find('textarea').element.style.height).toBe('126px')
  })

  it('measures again when the width changes, and stops on unmount', async () => {
    let resized!: (entries: unknown[]) => void
    const disconnect = vi.fn()
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: (entries: unknown[]) => void) {
          resized = callback
        }
        observe() {}
        disconnect = disconnect
      },
    )
    size({ scrollHeight: 0, offsetHeight: 0, clientHeight: 0 })
    const w = mount(Textarea, { props: { autosize: true, modelValue: 'a' }, attrs: { 'aria-label': 'A' } })
    const el = w.find('textarea').element
    expect(el.style.height).toBe('')
    size({ scrollHeight: 192, offsetHeight: 64, clientHeight: 62 })
    resized([{ contentRect: { width: 300 } }])
    await new Promise(requestAnimationFrame)
    expect(el.style.height).toBe('194px')
    w.unmount()
    expect(disconnect).toHaveBeenCalled()
  })
})
