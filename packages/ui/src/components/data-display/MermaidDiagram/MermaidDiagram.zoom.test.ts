import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import MermaidDiagram from './MermaidDiagram.vue'

const source = 'flowchart LR\n  A[Booking] --> B[Depot]'
const wrappers: { unmount: () => void }[] = []
afterEach(() => {
  while (wrappers.length) wrappers.pop()!.unmount()
})
const draw = (props: Record<string, unknown> = {}) => {
  const w = mount(MermaidDiagram, { props: { source, title: 'Sample', ...props }, attachTo: document.body })
  wrappers.push(w)
  return w
}
const width = (w: ReturnType<typeof draw>) => Number(w.find('[data-slot="mermaid-diagram-svg"]').attributes('width'))
const viewport = (w: ReturnType<typeof draw>) => w.find('[data-slot="mermaid-diagram-viewport"]')
const button = (w: ReturnType<typeof draw>, name: string) => w.findAll('button').find((b) => b.attributes('aria-label') === name || b.text() === name)!
const pointer = (el: Element, type: string, init: PointerEventInit) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, ...init }))

describe('MermaidDiagram: zoomable', () => {
  it('adds nothing by default', () => {
    const w = draw()
    expect(w.find('[data-slot="mermaid-diagram-zoom"]').exists()).toBe(false)
    expect(viewport(w).attributes('tabindex')).toBeUndefined()
  })
  it('zooms with the buttons and the keyboard, resets, and stops at the maximum', async () => {
    const w = draw({ zoomable: true })
    const natural = width(w)
    expect(viewport(w).attributes('aria-label')).toBe('Sample, zoomable diagram')
    await button(w, 'Zoom in').trigger('click')
    expect(width(w)).toBeCloseTo(natural * 1.25, 4)
    await viewport(w).trigger('keydown', { key: '-' })
    expect(width(w)).toBeCloseTo(natural, 4)
    await viewport(w).trigger('keydown', { key: '+' })
    await button(w, 'Reset zoom').trigger('click')
    expect(width(w)).toBe(natural)
    for (let i = 0; i < 12; i++) await button(w, 'Zoom in').trigger('click')
    expect(width(w)).toBeCloseTo(natural * 4, 4)
    expect(button(w, 'Zoom in').attributes('disabled')).toBeDefined()
  })
  it('zooms with Ctrl plus wheel only, pans by mouse drag and pinches with two fingers', async () => {
    const w = draw({ zoomable: true })
    const natural = width(w)
    const el = viewport(w).element as HTMLElement
    el.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }))
    await nextTick()
    expect(width(w)).toBe(natural)
    el.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, ctrlKey: true, bubbles: true, cancelable: true }))
    await nextTick()
    expect(width(w)).toBeGreaterThan(natural)

    el.scrollLeft = 50
    pointer(el, 'pointerdown', { pointerId: 1, pointerType: 'mouse', clientX: 100, clientY: 0 })
    pointer(el, 'pointermove', { pointerId: 1, pointerType: 'mouse', clientX: 80, clientY: 0 })
    pointer(el, 'pointerup', { pointerId: 1, pointerType: 'mouse' })
    expect(el.scrollLeft).toBe(70)

    await button(w, 'Reset zoom').trigger('click')
    pointer(el, 'pointerdown', { pointerId: 2, pointerType: 'touch', clientX: 0, clientY: 0 })
    pointer(el, 'pointerdown', { pointerId: 3, pointerType: 'touch', clientX: 100, clientY: 0 })
    pointer(el, 'pointermove', { pointerId: 3, pointerType: 'touch', clientX: 200, clientY: 0 })
    await nextTick()
    expect(width(w)).toBeCloseTo(natural * 2, 4)
  })
  it('returns to the fitted size for a new source', async () => {
    const w = draw({ zoomable: true })
    await button(w, 'Zoom in').trigger('click')
    await w.setProps({ source: 'flowchart LR\n  A[Booking] --> C[Yard]' })
    expect(button(w, 'Reset zoom').attributes('disabled')).toBeDefined()
  })
})

describe('MermaidDiagram: labels', () => {
  it('takes the prop over the provider over English', () => {
    const w = mount(ConfigProvider, {
      props: { labels: { 'mermaidDiagram.showText': 'Als Text', 'mermaidDiagram.showSource': 'Quelle' } },
      slots: { default: () => h(MermaidDiagram, { source, labels: { showSource: 'Quelltext' } }) },
    })
    expect(w.text()).toContain('Als Text')
    expect(w.text()).toContain('Quelltext')
    expect(w.text()).not.toContain('Show')
  })
  it('translates the error title', () => {
    const w = draw({ source: 'flowchart LR\n  A[', labels: { errorSyntax: 'Fehler in Zeile {line}, Spalte {column}' } })
    expect(w.find('[data-slot="mermaid-diagram-error-title"]').text()).toMatch(/^Fehler in Zeile 2, Spalte \d+$/)
  })
})
