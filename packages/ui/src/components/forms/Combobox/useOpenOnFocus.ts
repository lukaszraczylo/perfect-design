import { onBeforeUnmount, onMounted, ref } from 'vue'

const DIALOG_FOCUS_SETTLE_MS = 300

/**
 * Whether focus opens the list. A dialog moves focus to its first field when it opens, then hides the rest of the
 * page from assistive technology a few ticks later. A list that opened on that focus would be hidden with the page,
 * so the first focus inside a dialog does not open it. A click, a key press or a later focus still does.
 */
export function useOpenOnFocus(element: () => HTMLElement | null | undefined) {
  const openOnFocus = ref(true)
  let timer: ReturnType<typeof setTimeout> | undefined
  onMounted(() => {
    if (!element()?.closest('[role="dialog"], [role="alertdialog"]')) return
    openOnFocus.value = false
    timer = setTimeout(() => (openOnFocus.value = true), DIALOG_FOCUS_SETTLE_MS)
  })
  onBeforeUnmount(() => clearTimeout(timer))
  return openOnFocus
}
