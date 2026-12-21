import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, type Component } from 'vue'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './Dialog'
import { Popover, PopoverContent, PopoverTrigger } from './Popover'
import { Combobox } from '../forms/Combobox'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

async function flush() {
  for (let i = 0; i < 4; i++) {
    await nextTick()
    await new Promise((r) => setTimeout(r, 10))
  }
}

function openInDialog(body: () => ReturnType<typeof h>) {
  const Host = defineComponent({
    setup: () => () =>
      h(Dialog, { open: true }, () =>
        h(DialogContent, null, () => [
          h(DialogHeader, null, () => [h(DialogTitle, null, () => 'Title'), h(DialogDescription, null, () => 'Desc')]),
          body(),
        ]),
      ),
  })
  wrapper = mount(Host, { attachTo: document.body })
}

const hiddenFromAT = (el: Element) => el.closest('[aria-hidden="true"]') !== null

const cases: { name: string; content: string; open: () => Promise<void>; body: () => ReturnType<typeof h> }[] = [
  {
    name: 'Combobox',
    content: '[data-slot="combobox-content"]',
    body: () => h(Combobox as Component, { label: 'Tenant', options: [{ value: 'a', label: 'Alpha' }] }),
    open: async () => {
      const input = document.querySelector('[data-slot="combobox-input"]') as HTMLInputElement
      input.blur()
      await flush()
      input.focus()
      input.click()
    },
  },
  {
    name: 'Popover',
    content: '[data-slot="popover-content"]',
    body: () =>
      h(Popover, { defaultOpen: false }, () => [
        h(PopoverTrigger, null, () => 'More'),
        h(PopoverContent, { 'aria-label': 'More' }, () => 'Panel'),
      ]),
    open: async () => {
      document.querySelector('[data-slot="popover-trigger"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    },
  },
]

describe('floating surfaces opened inside a Dialog', () => {
  it.each(cases)('$name stacks on the modal layer and stays visible to assistive technology', async (c) => {
    openInDialog(c.body)
    await flush()
    await c.open()
    await flush()
    const content = document.querySelector(c.content)
    expect(content, `${c.name} content did not open`).not.toBeNull()
    expect.soft(hiddenFromAT(content!), 'hidden from assistive technology').toBe(false)
    expect.soft(content!.className).toContain('z-(--z-modal)')
    expect.soft(content!.className).not.toContain('z-(--z-dropdown)')
  })
})

describe('Combobox that a Dialog focuses on open', () => {
  it('does not open its list on the dialog focus, and opens it visible on a click', async () => {
    openInDialog(() => h(Combobox as Component, { label: 'Tenant', options: [{ value: 'a', label: 'Alpha' }] }))
    await flush()
    expect(document.querySelector('[data-slot="combobox-content"]'), 'list opened on the dialog focus').toBeNull()
    const input = document.querySelector('[data-slot="combobox-input"]') as HTMLInputElement
    input.click()
    await flush()
    const content = document.querySelector('[data-slot="combobox-content"]')
    expect(content, 'list did not open on click').not.toBeNull()
    expect(hiddenFromAT(content!), 'hidden from assistive technology').toBe(false)
  })
})
