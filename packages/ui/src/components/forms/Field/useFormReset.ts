import { onBeforeUnmount, onMounted, type Ref } from 'vue'

/**
 * Calls `restore` after the form that owns `el` is reset. The browser resets only native values, so a control with a
 * model must put its own initial value back and emit it. A reset that a listener cancels is ignored.
 */
export function useFormReset(el: Ref<Element | null | undefined>, restore: () => void) {
  let form: HTMLFormElement | null = null

  function onReset(event: Event) {
    // The event fires before the browser resets the native controls.
    setTimeout(() => {
      if (form && !event.defaultPrevented) restore()
    })
  }

  onMounted(() => {
    const node = el.value
    if (!node) return
    form = (node as HTMLInputElement).form ?? node.closest('form')
    form?.addEventListener('reset', onReset)
  })
  onBeforeUnmount(() => {
    form?.removeEventListener('reset', onReset)
    form = null
  })
}
