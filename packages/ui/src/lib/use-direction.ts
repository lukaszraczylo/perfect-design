import { computed, getCurrentInstance, onBeforeUnmount, onMounted, ref, type ComputedRef } from 'vue'
import { useConfig } from '../components/layout/ConfigProvider/config'
import { isRtl } from './direction'

export type Direction = 'ltr' | 'rtl'

/** Reads the direction again; with a target, only when the target is inside the reader's wrapper. */
type Reader = (entered?: Node) => void
const readers = new Set<Reader>()
let observer: MutationObserver | undefined

// A `dir` on any other wrapper is not observed: it is read again when focus enters, before a key can arrive.
const onFocusin = (event: FocusEvent) => readers.forEach((r) => r(event.target as Node))

function track(read: Reader) {
  readers.add(read)
  if (observer) return
  observer = new MutationObserver(() => readers.forEach((r) => r()))
  for (const el of [document.documentElement, document.body]) observer.observe(el, { attributes: true, attributeFilter: ['dir'] })
  document.addEventListener('focusin', onFocusin, true)
}
function untrack(read: Reader) {
  readers.delete(read)
  if (readers.size) return
  observer?.disconnect()
  observer = undefined
  document.removeEventListener('focusin', onFocusin, true)
}

/**
 * The `dir` to bind on a reka-ui root: the prop, then the ConfigProvider, then `rtl` when the page around the component is right to left.
 * It is `undefined` on a left-to-right page. reka-ui writes `ltr` when it gets no direction, also on portalled content.
 */
export function useInheritedDirection(own: () => string | undefined = () => undefined): ComputedRef<Direction | undefined> {
  const config = useConfig()
  const instance = getCurrentInstance()
  const pageRtl = ref(false)
  const read: Reader = (entered) => {
    const wrapper = (instance?.proxy?.$el as Node | undefined)?.parentElement
    if (entered && !wrapper?.contains(entered)) return
    pageRtl.value = isRtl(wrapper)
  }
  // After mount, so that the first client render equals the server render.
  onMounted(() => {
    read()
    track(read)
  })
  onBeforeUnmount(() => untrack(read))
  const known = (dir: string | undefined): dir is Direction => dir === 'ltr' || dir === 'rtl'
  return computed(() => {
    const prop = own()
    if (known(prop)) return prop
    const configured = config.value.dir
    if (known(configured)) return configured
    return pageRtl.value ? 'rtl' : undefined
  })
}
