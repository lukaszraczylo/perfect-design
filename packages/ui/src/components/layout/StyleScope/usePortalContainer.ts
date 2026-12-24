import { nextTick, onBeforeMount, onMounted, onUnmounted, shallowRef, watch, type ShallowRef } from 'vue'

const COPIED = ['data-style', 'data-theme', 'data-palette', 'data-font', 'data-corner', 'data-surface', 'data-code-theme', 'dir', 'lang']

/** A `display: contents` element for portalled content that mirrors the theme attributes of the scope. Client only. */
export function usePortalContainer(
  enabled: () => boolean,
  scope: () => Node | undefined,
  parentTarget: () => string | HTMLElement | undefined,
): ShallowRef<HTMLElement | undefined> {
  const container = shallowRef<HTMLElement>()
  let observer: MutationObserver | undefined

  function create() {
    if (typeof document === 'undefined' || container.value) return
    const box = document.createElement('div')
    box.className = 'contents text-foreground'
    box.dataset.slot = 'style-scope-portal'
    const to = parentTarget()
    // Inside an outer scope's container, so its attributes still cascade.
    const host = typeof to === 'string' ? document.querySelector(to) : to
    ;(host ?? document.body).appendChild(box)
    container.value = box
  }
  function follow() {
    const el = scope()
    const box = container.value
    if (!(el instanceof Element) || !box) return
    const sync = () => {
      for (const name of COPIED) {
        const value = el.getAttribute(name)
        if (value === null) box.removeAttribute(name)
        else box.setAttribute(name, value)
      }
      box.classList.toggle('dark', el.classList.contains('dark'))
    }
    sync()
    observer = new MutationObserver(sync)
    observer.observe(el, { attributes: true, attributeFilter: [...COPIED, 'class'] })
  }
  function release() {
    observer?.disconnect()
    observer = undefined
    const box = container.value
    container.value = undefined
    return box
  }

  // Before the subtree renders, so that its teleports find the target.
  onBeforeMount(() => enabled() && create())
  onMounted(follow)
  watch(enabled, async (on) => {
    if (on) {
      create()
      await nextTick()
      follow()
      return
    }
    const box = release()
    // Content moves out first.
    await nextTick()
    box?.remove()
  })
  onUnmounted(() => release()?.remove())
  return container
}
