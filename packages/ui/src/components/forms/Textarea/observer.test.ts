import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import Textarea from './Textarea.vue'
import PromptInput from '../PromptInput/PromptInput.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe.each([
  ['Textarea', Textarea, { autosize: true }],
  ['PromptInput', PromptInput, {}],
] as const)('%s ResizeObserver', (_name, component, props) => {
  it('resizes its own target in a later frame, and drops the frame on unmount', () => {
    let notify!: (entries: unknown[]) => void
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: typeof notify) {
        notify = callback
      }
      observe() {}
      disconnect() {}
    })
    let frame: (() => void) | undefined
    vi.stubGlobal('requestAnimationFrame', (run: () => void) => ((frame = run), 7))
    const cancel = vi.fn()
    vi.stubGlobal('cancelAnimationFrame', cancel)
    wrapper = mount(component, { props, attrs: { 'aria-label': 'x' } })
    const area = wrapper.find('textarea').element
    Object.defineProperty(area, 'scrollHeight', { value: 60 })
    area.style.height = ''
    notify([{ contentRect: { width: 100 } }])
    expect(area.style.height).toBe('')
    frame!()
    expect(area.style.height).not.toBe('')
    notify([{ contentRect: { width: 120 } }])
    wrapper.unmount()
    wrapper = undefined
    expect(cancel).toHaveBeenCalledWith(7)
  })
})
