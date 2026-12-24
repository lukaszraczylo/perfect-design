import { computed, getCurrentInstance, onBeforeUnmount, onMounted, ref, type ComputedRef } from 'vue'
import { useConfig } from '../components/layout/ConfigProvider/config'
import { isRtl } from './direction'

export type Direction = 'ltr' | 'rtl'

const readers = new Set<() => void>()
let observer: MutationObserver | undefined

function track(read: () => void) {
  readers.add(read)
  if (observer) return
  observer = new MutationObserver(() => readers.forEach((r) => r()))
  for (const el of [document.documentElement, document.body]) observer.observe(el, { attributes: true, attributeFilter: ['dir'] })
}
function untrack(read: () => void) {
  readers.delete(read)
  if (readers.size) return
  observer?.disconnect()
  observer = undefined
}

/**
 * The `dir` to bind on a reka-ui root: the prop, then the ConfigProvider, then `rtl` when the page around the component is right to left.
 * It is `undefined` on a left-to-right page. reka-ui writes `ltr` when it gets no direction, also on portalled content.
 */
export function useInheritedDirection(own: () => string | undefined = () => undefined): ComputedRef<Direction | undefined> {
  const config = useConfig()
  const instance = getCurrentInstance()
  const pageRtl = ref(false)
  const read = () => {
    pageRtl.value = isRtl((instance?.proxy?.$el as Node | undefined)?.parentElement)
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
