import { onBeforeUnmount, onMounted, onUpdated, watch } from 'vue'
import { useFieldContext } from '../Field/useFieldContext'

/**
 * Makes a required, empty control that has no native value of its own block form submission: a visually hidden
 * required input is placed after it, only while `needed`. A failed check shows the browser message in the Field
 * and moves focus back to the control. The input is added to the DOM directly, so the control's root stays as it is.
 */
export function useRequiredProxy(control: () => Node | null | undefined, needed: () => boolean, disabled: () => boolean) {
  const field = useFieldContext()
  let proxy: HTMLInputElement | null = null

  // A component with a fragment root reports a text anchor; the control is the first element after it.
  function element(): HTMLElement | null {
    let node = control() ?? null
    while (node && !(node instanceof HTMLElement)) node = node.nextSibling
    return node
  }

  function remove() {
    if (!proxy) return
    proxy.remove()
    proxy = null
    field?.setNativeError?.('')
  }

  function create(): HTMLInputElement {
    const input = document.createElement('input')
    input.type = 'text'
    input.required = true
    input.tabIndex = -1
    input.className = 'sr-only'
    input.setAttribute('aria-hidden', 'true')
    input.dataset.slot = 'required-proxy'
    input.addEventListener('invalid', () => field?.setNativeError?.(input.validationMessage))
    input.addEventListener('focus', () => {
      const el = element()
      const target = el?.matches('button, input, [tabindex="0"]') ? el : el?.querySelector<HTMLElement>('[tabindex="0"], button, input')
      target?.focus()
    })
    return input
  }

  function sync() {
    const el = needed() ? element() : null
    if (!el?.parentNode) return remove()
    proxy ??= create()
    proxy.disabled = disabled()
    if (el.nextSibling !== proxy) el.after(proxy)
  }

  onMounted(sync)
  onUpdated(sync)
  watch([needed, disabled], sync, { flush: 'post' })
  onBeforeUnmount(remove)
}
