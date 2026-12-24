/** Handlers shared by the modal panels (Dialog, AlertDialog, Sheet). */
import { injectDialogRootContext } from 'reka-ui'

/** Toasts and tours sit above the modal layer; using one must not count as leaving the panel. */
export function keepOpenForLayersAbove(event: Event) {
  const target = (event as CustomEvent<{ originalEvent?: Event }>).detail?.originalEvent?.target ?? event.target
  if (target instanceof Element && target.closest('[data-slot="toaster"], [data-slot="tour"]')) event.preventDefault()
}

// A menu item is gone once the menu closes, so the element to return to is the trigger that labels its menu.
function openerOf(active: Element | null): HTMLElement | null {
  let el = active
  const seen = new Set<Element>()
  while (el && !seen.has(el)) {
    seen.add(el)
    const labelledBy = el.closest('[role="menu"][aria-labelledby]')?.getAttribute('aria-labelledby')
    const trigger = labelledBy ? document.getElementById(labelledBy) : null
    if (!trigger) break
    el = trigger
  }
  return el instanceof HTMLElement && el !== document.body ? el : null
}

/** Returns focus to the opener when there is no `DialogTrigger` to return it to. */
export function useReturnFocus() {
  const root = injectDialogRootContext()
  let opener: HTMLElement | null = null
  return {
    onOpenAutoFocus() {
      opener = openerOf(document.activeElement)
    },
    onCloseAutoFocus(event: Event) {
      const target = opener
      opener = null
      if (event.defaultPrevented || root.triggerElement.value?.isConnected || !target?.isConnected) return
      event.preventDefault()
      target.focus()
    },
  }
}
