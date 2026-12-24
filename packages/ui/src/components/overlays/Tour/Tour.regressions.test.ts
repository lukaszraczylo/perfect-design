import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { Dialog, DialogContent, DialogTitle } from '../Dialog'
import Tour from './Tour.vue'
import { tourCardVariants } from './variants'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})
const q = (s: string) => document.body.querySelector<HTMLElement>(s)
const settle = async () => {
  for (let i = 0; i < 4; i++) {
    await new Promise((r) => setTimeout(r, 5))
    await nextTick()
  }
}
const steps = [
  { target: null, title: 'One' },
  { target: null, title: 'Two' },
]

describe('inside a dialog', () => {
  it('is above the modal layer, takes pointer events and focus, and leaves the dialog open', async () => {
    const dialog = ref(true)
    const tour = ref(false)
    const step = ref(0)
    wrapper = mount(
      defineComponent(() => () => [
        h(Dialog, { open: dialog.value, 'onUpdate:open': (v: boolean) => (dialog.value = v) }, () => h(DialogContent, null, () => h(DialogTitle, null, () => 'T'))),
        h(Tour, { steps, open: tour.value, step: step.value, 'onUpdate:open': (v: boolean) => (tour.value = v), 'onUpdate:step': (v: number) => (step.value = v) }),
      ]),
      { attachTo: document.body },
    )
    await settle()
    tour.value = true
    await settle()
    expect(q('[data-slot="tour"]')!.className).toContain('z-[calc(var(--z-modal)+1)]')
    expect(q('[data-slot="tour"]')!.className).toContain('pointer-events-auto')
    expect(q('[data-slot="tour-card"]')!.contains(document.activeElement)).toBe(true)
    const next = q('[data-slot="tour-next"]')!
    next.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }))
    next.focus()
    next.click()
    await settle()
    expect(step.value).toBe(1)
    expect(dialog.value).toBe(true)
    expect(document.activeElement).not.toBe(document.body)
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await settle()
    expect(tour.value).toBe(false)
    expect(dialog.value).toBe(true)
  })
})

describe('card and keys', () => {
  it('scrolls a card that is taller than the viewport', () => {
    const classes = tourCardVariants()
    expect(classes).toContain('max-h-[calc(100dvh-1rem)]')
    expect(classes).toContain('overflow-y-auto')
  })

  it('swaps the arrow keys in right-to-left and ignores modified arrows', async () => {
    const real = window.getComputedStyle
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
      const style = real(el, pseudo)
      if ((el as HTMLElement).dataset?.slot === 'tour-card') Object.defineProperty(style, 'direction', { value: 'rtl', configurable: true })
      return style
    })
    wrapper = mount(Tour, { props: { steps, defaultOpen: true }, attachTo: document.body })
    await settle()
    const key = (k: string, extra: KeyboardEventInit = {}) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra }))
    expect(key('ArrowLeft', { altKey: true })).toBe(true)
    await nextTick()
    expect(q('[data-slot="tour-card"]')!.dataset.step).toBe('0')
    key('ArrowLeft')
    await nextTick()
    expect(q('[data-slot="tour-card"]')!.dataset.step).toBe('1')
    key('ArrowRight')
    await nextTick()
    expect(q('[data-slot="tour-card"]')!.dataset.step).toBe('0')
  })
})

describe('late target', () => {
  it('adds the spotlight when the target mounts after its step', async () => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top: 10, left: 10, width: 50, height: 20 } as DOMRect)
    const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect')
    wrapper = mount(Tour, { props: { steps: [{ target: '#late', title: 'Late' }], defaultOpen: true }, attachTo: document.body })
    await settle()
    expect(q('[data-slot="tour-spotlight"]')).toBeNull()
    const el = document.createElement('div')
    el.id = 'late'
    document.body.append(el)
    await settle()
    expect(q('[data-slot="tour-spotlight"]')).not.toBeNull()
    expect(disconnect).toHaveBeenCalled()
  })
})

describe('Tour with text fields in step content', () => {
  const steps = [
    { target: null, title: 'First' },
    { target: null, title: 'Second' },
  ]
  const open = () =>
    mount(Tour, {
      props: { steps, open: true, teleport: false },
      slots: { description: '<input aria-label="Name" /><select aria-label="Kind"><option>a</option></select><textarea aria-label="Note" />' },
      attachTo: document.body,
    })
  const press = async (el: Element, key: string, init: KeyboardEventInit = {}) => {
    const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
    el.dispatchEvent(e)
    await nextTick()
    return e
  }

  it('wraps Tab from the last button to the first field, and Shift+Tab back', async () => {
    const w = open()
    await nextTick()
    const input = w.find('input').element
    const last = w.find('[data-slot="tour-next"]').element as HTMLElement
    last.focus()
    await press(last, 'Tab')
    expect(document.activeElement).toBe(input)
    await press(input, 'Tab', { shiftKey: true })
    expect(document.activeElement).toBe(last)
    w.unmount()
  })

  it.each(['input', 'select', 'textarea'])('leaves the arrow keys to a focused %s', async (tag) => {
    const w = open()
    await nextTick()
    const field = w.find(tag).element
    const e = await press(field, 'ArrowRight')
    expect(e.defaultPrevented).toBe(false)
    expect(w.emitted('update:step')).toBeUndefined()
    w.unmount()
  })
})
