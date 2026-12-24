import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/** True while the element has more content than it can show, so it must be reachable with the keyboard. */
export function useOverflow(el: Ref<HTMLElement | null>): Ref<boolean> {
  const overflowing = ref(false)
  let resize: ResizeObserver | undefined
  let mutation: MutationObserver | undefined
  const measure = () => {
    const node = el.value
    overflowing.value = !!node && node.scrollHeight > node.clientHeight + 1
  }
  onMounted(() => {
    const node = el.value
    if (!node) return
    const watchSizes = () => {
      resize?.observe(node)
      for (const child of Array.from(node.children)) resize?.observe(child)
    }
    if (typeof ResizeObserver !== 'undefined') resize = new ResizeObserver(measure)
    mutation = new MutationObserver(() => {
      watchSizes()
      measure()
    })
    mutation.observe(node, { childList: true, subtree: true, characterData: true })
    watchSizes()
    measure()
  })
  onBeforeUnmount(() => {
    resize?.disconnect()
    mutation?.disconnect()
  })
  return overflowing
}
