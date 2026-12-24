import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogTitle } from './index'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})
const q = (s: string) => document.body.querySelector<HTMLButtonElement>(s)!
const settle = async () => {
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r, 0))
    await nextTick()
  }
}
function deferred() {
  let resolve!: () => void
  let reject!: (e: Error) => void
  const promise = new Promise<void>((ok, fail) => {
    resolve = ok
    reject = fail
  })
  return { promise, resolve, reject }
}
function make(action: () => unknown, extra: Record<string, unknown> = {}, onVueError?: (e: unknown) => void) {
  const open = ref(true)
  wrapper = mount(
    defineComponent(() => () =>
      h(AlertDialog, { open: open.value, 'onUpdate:open': (v: boolean) => (open.value = v) }, () =>
        h(AlertDialogContent, null, () => [h(AlertDialogTitle, null, () => 'T'), h(AlertDialogCancel, null, () => 'Cancel'), h(AlertDialogAction, { action, ...extra }, () => 'Delete')]),
      ),
    ),
    { attachTo: document.body, global: { config: { errorHandler: onVueError } } },
  )
  return open
}
const actionButton = () => q('[data-slot="alert-dialog-action"]')
const escape = () => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))

describe('AlertDialogAction with an async action', () => {
  it('waits in a pending state, then closes', async () => {
    const job = deferred()
    const action = vi.fn(() => job.promise)
    const open = make(action)
    await settle()
    actionButton().focus()
    actionButton().click()
    actionButton().click()
    await settle()
    expect(action).toHaveBeenCalledTimes(1)
    expect(open.value).toBe(true)
    expect(actionButton().getAttribute('aria-busy')).toBe('true')
    expect(actionButton().getAttribute('aria-disabled')).toBe('true')
    expect(actionButton().querySelector('[data-slot="spinner"]')).not.toBeNull()
    expect(q('[data-slot="alert-dialog-cancel"]').disabled).toBe(true)
    escape()
    await settle()
    expect(open.value).toBe(true)
    job.resolve()
    await settle()
    expect(open.value).toBe(false)
  })

  it('stays open and reports the error when the action rejects', async () => {
    const onError = vi.fn()
    const failure = new Error('locked')
    const open = make(() => Promise.reject(failure), { onError })
    await settle()
    actionButton().click()
    await settle()
    expect(open.value).toBe(true)
    expect(onError).toHaveBeenCalledWith(failure)
    expect(actionButton().hasAttribute('aria-busy')).toBe(false)
    expect(q('[data-slot="alert-dialog-cancel"]').disabled).toBe(false)
  })

  it('passes an unhandled error to the app error handler', async () => {
    const handler = vi.fn()
    const open = make(
      () => {
        throw new Error('boom')
      },
      {},
      handler,
    )
    await settle()
    actionButton().click()
    await settle()
    expect(handler).toHaveBeenCalled()
    expect(open.value).toBe(true)
  })

  it('does not close a dialog the app reopened while the old action was running', async () => {
    const job = deferred()
    const open = make(() => job.promise)
    await settle()
    actionButton().click()
    await settle()
    open.value = false
    await settle()
    open.value = true
    await settle()
    expect(q('[data-slot="alert-dialog-cancel"]').disabled).toBe(false)
    job.resolve()
    await settle()
    expect(open.value).toBe(true)
  })
})
