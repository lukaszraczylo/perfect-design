import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, reactive, type VNode } from 'vue'
import Toaster from '../feedback/Toaster/Toaster.vue'
import { useToastStore } from '../../stores/toast'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './Dialog'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './Tooltip'
import Tour from './Tour/Tour.vue'

const wait = async () => {
  await flushPromises()
  await new Promise((r) => setTimeout(r, 60))
  await flushPromises()
}
const escape = async () => {
  ;(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  await wait()
}
const byId = (id: string) => document.getElementById(id) as HTMLElement
const dialogOpen = () => !!document.querySelector('[data-slot=dialog-content]')

let wrapper: ReturnType<typeof mount> | undefined
beforeEach(() => setActivePinia(createPinia()))
afterEach(async () => {
  wrapper?.unmount()
  wrapper = undefined
  await wait()
  document.body.innerHTML = ''
})

/** A page button that opens a Dialog, with `inside` in the dialog and `outside` next to it. */
async function page(inside: () => VNode[], outside: () => VNode[] = () => []) {
  const state = reactive({ open: false, modal: true })
  const Host = defineComponent({
    render: () => [
      h('button', { id: 'opener' }, 'Open'),
      h(Dialog, { open: state.open, modal: state.modal, 'onUpdate:open': (v: boolean) => (state.open = v) }, () =>
        h(DialogContent, null, () => [h(DialogTitle, null, () => 'Sample'), h(DialogDescription, null, () => 'Sample text'), h('button', { id: 'inside' }, 'Inside'), ...inside()]),
      ),
      ...outside(),
    ],
  })
  wrapper = mount(Host, { attachTo: document.body })
  byId('opener').focus()
  state.open = true
  await wait()
  byId('inside').focus()
  return state
}

describe('Escape with a layer above an open Dialog', () => {
  it('closes a Tooltip first, then the Dialog', async () => {
    await page(() => [
      h(TooltipProvider, { delayDuration: 0 }, () => h(Tooltip, null, () => [h(TooltipTrigger, { asChild: true }, () => h('button', { id: 'tip' }, 'Tip')), h(TooltipContent, null, () => 'Sample tip')])),
    ])
    byId('tip').focus()
    await wait()
    expect(document.querySelector('[data-slot=tooltip-content]')).not.toBeNull()
    await escape()
    expect(document.querySelector('[data-slot=tooltip-content]')).toBeNull()
    expect(dialogOpen()).toBe(true)
    expect(document.activeElement).toBe(byId('tip'))
    await escape()
    expect(dialogOpen()).toBe(false)
    expect(document.activeElement).toBe(byId('opener'))
  })

  it('closes a Tour first, returns focus, then the Dialog', async () => {
    const tour = reactive({ open: false })
    await page(
      () => [],
      () => [h(Tour, { open: tour.open, 'onUpdate:open': (v: boolean) => (tour.open = v), steps: [{ title: 'Sample step', target: null }] })],
    )
    tour.open = true
    await wait()
    expect(document.querySelector('[data-slot=tour-card]')!.contains(document.activeElement)).toBe(true)
    await escape()
    expect(tour.open).toBe(false)
    expect(dialogOpen()).toBe(true)
    expect(document.activeElement).toBe(byId('inside'))
    await escape()
    expect(dialogOpen()).toBe(false)
    expect(document.activeElement).toBe(byId('opener'))
  })

  it('leaves a Toast without focus alone and closes the Dialog', async () => {
    await page(
      () => [],
      () => [h(Toaster)],
    )
    useToastStore().push({ title: 'Sample notice', duration: 0 })
    await wait()
    await escape()
    expect(dialogOpen()).toBe(false)
    expect(useToastStore().toasts).toHaveLength(1)
    expect(document.activeElement).toBe(byId('opener'))
  })

  it('keeps focus inside the Dialog when a Toast is asked to take it', async () => {
    await page(
      () => [],
      () => [h(Toaster)],
    )
    useToastStore().push({ title: 'Sample notice', duration: 0 })
    await wait()
    document.querySelector<HTMLElement>('[data-slot=toast] button')!.focus()
    await wait()
    expect(document.activeElement).toBe(byId('inside'))
  })

  it('dismisses a focused Toast and leaves a non-modal Dialog open', async () => {
    const state = await page(
      () => [],
      () => [h(Toaster)],
    )
    state.open = false
    await wait()
    state.modal = false
    state.open = true
    await wait()
    useToastStore().push({ title: 'Sample notice', duration: 0 })
    await wait()
    const dismiss = document.querySelector<HTMLElement>('[data-slot=toast] button')!
    dismiss.focus()
    await wait()
    expect(document.activeElement).toBe(dismiss)
    const open = dialogOpen()
    expect(open).toBe(true)
    await escape()
    expect(useToastStore().toasts).toHaveLength(0)
    expect(dialogOpen()).toBe(true)
  })
})
