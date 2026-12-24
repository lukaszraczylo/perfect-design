import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref, type Component } from 'vue'
import { AlertDialog, AlertDialogContent } from '../AlertDialog'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './index'
import { Sheet, SheetContent, SheetTitle, sheetVariants } from '../Sheet'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../DropdownMenu'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})
const q = (s: string) => document.body.querySelector<HTMLElement>(s)
const settle = async () => {
  for (let i = 0; i < 4; i++) {
    await new Promise((r) => setTimeout(r, 5))
    await nextTick()
  }
}

describe.each([
  ['dialog', Dialog, DialogContent, DialogTitle],
  ['sheet', Sheet, SheetContent, SheetTitle],
])('%s and toasts', (slot, Root, Content, Title) => {
  it('stays open when a toast is used, and still closes on an outside press', async () => {
    const open = ref(true)
    wrapper = mount(
      defineComponent(() => () => h(Root as Component, { open: open.value, 'onUpdate:open': (v: boolean) => (open.value = v) }, () => h(Content as Component, null, () => h(Title, null, () => 'T')))),
      { attachTo: document.body },
    )
    const toaster = document.createElement('section')
    toaster.setAttribute('data-slot', 'toaster')
    toaster.innerHTML = '<button type="button">Dismiss</button>'
    document.body.append(toaster)
    await settle()
    const press = (el: Element) => {
      el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }))
      ;(el as HTMLElement).click()
    }
    press(toaster.querySelector('button')!)
    await settle()
    expect(open.value).toBe(true)
    press(q(`[data-slot="${slot}-overlay"]`)!)
    await settle()
    expect(open.value).toBe(false)
  })
})

describe('stacking', () => {
  it.each([
    ['dialog-overlay', Dialog, DialogContent],
    ['sheet-overlay', Sheet, SheetContent],
    ['alert-dialog-overlay', AlertDialog, AlertDialogContent],
  ])('%s shares the modal layer, so a later overlay dims an earlier panel', async (slot, Root, Content) => {
    wrapper = mount(Root as Component, { props: { open: true }, slots: { default: () => h(Content as Component) }, attachTo: document.body })
    await nextTick()
    expect(q(`[data-slot="${slot}"]`)!.className).toContain('z-(--z-modal)')
  })
})

describe('close button clearance', () => {
  it.each([
    ['dialog', Dialog, DialogContent],
    ['sheet', Sheet, SheetContent],
  ])('%s pads the header only while the close button shows', async (slot, Root, Content) => {
    for (const showClose of [true, false]) {
      wrapper = mount(Root as Component, { props: { open: true }, slots: { default: () => h(Content as Component, { showClose }, () => h(DialogHeader)) }, attachTo: document.body })
      await nextTick()
      expect(q(`[data-slot="${slot}-content"]`)!.className.includes(`[&_[data-slot=${slot}-header]]:pe-6`)).toBe(showClose)
      wrapper.unmount()
      wrapper = undefined
      document.body.innerHTML = ''
    }
  })
})

describe('inset sheet', () => {
  it('keeps a full-height inset sheet inside the viewport', () => {
    for (const side of ['top', 'bottom'] as const) {
      const classes = sheetVariants({ side, size: 'full', inset: true })
      expect(classes).toContain('h-[calc(100dvh-1rem)]')
    }
    expect(sheetVariants({ side: 'bottom', size: 'full', inset: false })).not.toContain('h-[calc(100dvh-1rem)]')
  })
})

describe('focus return without a DialogTrigger', () => {
  function make(onCloseAutoFocus?: (e: Event) => void) {
    const open = ref(false)
    wrapper = mount(
      defineComponent(() => () => [
        h(DropdownMenu, null, () => [
          h(DropdownMenuTrigger, { 'data-testid': 'menu-trigger' }, () => 'Actions'),
          h(DropdownMenuContent, null, () => h(DropdownMenuItem, { onSelect: () => (open.value = true) }, () => 'Rename')),
        ]),
        h('button', { id: 'other' }, 'Other'),
        h(Dialog, { open: open.value, 'onUpdate:open': (v: boolean) => (open.value = v) }, () => h(DialogContent, { onCloseAutoFocus }, () => h(DialogTitle, null, () => 'T'))),
      ]),
      { attachTo: document.body },
    )
    return open
  }
  async function fromMenu(open: { value: boolean }) {
    q('[data-testid="menu-trigger"]')!.focus()
    q('[data-testid="menu-trigger"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await settle()
    q('[data-slot="dropdown-menu-item"]')!.click()
    await settle()
    expect(open.value).toBe(true)
    open.value = false
    await settle()
  }

  it('goes back to the menu trigger when a menu item opened the dialog', async () => {
    await fromMenu(make())
    expect(document.activeElement).toBe(q('[data-testid="menu-trigger"]'))
  })

  it('goes back to the element that had focus when the dialog opened', async () => {
    const open = make()
    q('#other')!.focus()
    open.value = true
    await settle()
    open.value = false
    await settle()
    expect(document.activeElement).toBe(q('#other'))
  })

  it('leaves focus to the app when it prevents close-auto-focus', async () => {
    const open = make((e) => {
      e.preventDefault()
      q('#other')!.focus()
    })
    await fromMenu(open)
    expect(document.activeElement).toBe(q('#other'))
  })
})
