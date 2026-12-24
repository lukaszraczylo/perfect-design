import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { Carousel, CarouselContent, CarouselDots, CarouselItem, CarouselNext } from './index'

const proto = HTMLElement.prototype
const saved: Record<string, PropertyDescriptor | undefined> = {}
let scrolls: number[] = []
const mounted: VueWrapper[] = []

beforeEach(() => {
  scrolls = []
  for (const k of ['offsetLeft', 'scrollTo']) saved[k] = Object.getOwnPropertyDescriptor(proto, k)
  Object.defineProperty(proto, 'offsetLeft', { configurable: true, get(this: HTMLElement) { return Array.from(this.parentElement?.children ?? []).indexOf(this) * 100 } })
  Object.defineProperty(proto, 'scrollTo', { configurable: true, value: (o: { left: number }) => scrolls.push(o.left) })
})
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  for (const [k, d] of Object.entries(saved)) {
    if (d) Object.defineProperty(proto, k, d)
    else delete (proto as unknown as Record<string, unknown>)[k]
  }
  vi.useRealTimers()
  document.body.innerHTML = ''
})

function mk(initial: string[], props: Record<string, unknown> = {}, style = '') {
  const slides = ref(initial)
  const w = mount(
    defineComponent({
      setup: () => () =>
        h(Carousel, { label: 'Sample', style, ...props }, () => [
          h(CarouselContent, () => slides.value.map((s) => h(CarouselItem, { key: s }, () => s))),
          h(CarouselNext),
          h(CarouselDots),
        ]),
    }),
    { attachTo: document.body },
  )
  mounted.push(w)
  return { w, slides }
}
const names = (w: VueWrapper) => w.findAll('[data-slot="carousel-item"]').map((i) => `${i.text()}:${i.attributes('aria-label')}`)
const status = (w: VueWrapper) => w.find('[data-slot="carousel-status"]').text()

describe('Carousel slide changes', () => {
  it('scrolls to the current slide when slides arrive after mount', async () => {
    const { slides } = mk([], { modelValue: 2 })
    slides.value = ['a', 'b', 'c']
    await flushPromises()
    expect(scrolls.at(-1)).toBe(200)
  })

  it('renumbers keyed slides after a reorder', async () => {
    const { w, slides } = mk(['a', 'b', 'c'])
    slides.value = ['c', 'b', 'a']
    await flushPromises()
    expect(names(w)).toEqual(['c:1 of 3', 'b:2 of 3', 'a:3 of 3'])
  })

  it('announces a change the reader made, not the first render', async () => {
    const { w } = mk(['a', 'b', 'c'])
    await flushPromises()
    expect(status(w)).toBe('')
    await w.find('[data-slot="carousel-next"]').trigger('click')
    expect(status(w)).toBe('Slide 2 of 3')
    await w.findAll('[data-slot="carousel-dot"]')[2]!.trigger('click')
    expect(status(w)).toBe('Slide 3 of 3')
  })

  it('does not announce autoplay', async () => {
    vi.useFakeTimers()
    const { w } = mk(['a', 'b', 'c'], { autoplay: true, interval: 100 })
    await flushPromises()
    await vi.advanceTimersByTimeAsync(150)
    expect(w.findAll('[data-slot="carousel-item"]')[1]!.attributes('data-active')).toBe('')
    expect(status(w)).toBe('')
  })

  it.each([
    ['', 'ArrowRight'],
    ['direction: rtl', 'ArrowLeft'],
  ])('moves forward with the arrow that points forward (%s)', async (style, key) => {
    const { w } = mk(['a', 'b'], {}, style)
    await flushPromises()
    await w.find('[data-slot="carousel"]').trigger('keydown', { key })
    expect(status(w)).toBe('Slide 2 of 2')
  })
})
