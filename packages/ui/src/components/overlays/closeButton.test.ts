import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, type Component } from 'vue'
import { Dialog, DialogContent, DialogTitle, Sheet, SheetContent, SheetTitle } from './index'

afterEach(() => {
  document.body.innerHTML = ''
})

const cases: [string, Component, Component, Component][] = [
  ['dialog', Dialog, DialogContent, DialogTitle],
  ['sheet', Sheet, SheetContent, SheetTitle],
]

const scrollTo = async (el: Element, top: number) => {
  Object.defineProperty(el, 'scrollTop', { configurable: true, value: top })
  el.dispatchEvent(new Event('scroll'))
  await nextTick()
}

describe.each(cases)('%s close button with long content', (name, Root, Content, Title) => {
  const open = async () => {
    const w = mount(
      { render: () => h(Root, { open: true }, () => h(Content, { 'aria-describedby': undefined }, () => [h(Title, () => 'Title'), h('div', { class: 'inner' }, 'Long')])) },
      { attachTo: document.body },
    )
    await nextTick()
    await nextTick()
    const panel = document.querySelector(`[data-slot="${name}-content"]`)!
    const x = document.querySelector<HTMLElement>(`[data-slot="${name}-close-x"]`)!
    return { w, panel, x }
  }

  it('is untouched until the panel scrolls', async () => {
    const { w, x } = await open()
    expect(x.getAttribute('style')).toBeNull()
    expect(x.className).not.toContain('bg-popover')
    w.unmount()
  })
  it('moves with the scroll position and returns at the top', async () => {
    const { w, panel, x } = await open()
    await scrollTo(panel, 240)
    expect(x.style.transform).toBe('translateY(240px)')
    expect(x.classList).toContain('bg-popover')
    await scrollTo(panel, 0)
    expect(x.style.transform).toBe('')
    expect(x.classList).not.toContain('bg-popover')
    w.unmount()
  })
  it('ignores a scroll inside the panel', async () => {
    const { w, x } = await open()
    await scrollTo(document.querySelector('.inner')!, 90)
    expect(x.style.transform).toBe('')
    w.unmount()
  })
})
