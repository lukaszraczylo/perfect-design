import { computed, getCurrentInstance, onMounted, ref, type ComputedRef } from 'vue'

/**
 * The locale to format with: the given one, else the browser's. Server render and hydration use `server`, because the
 * server cannot know the browser's locale and both sides must produce the same text.
 */
export function useShownLocale(given: () => string | undefined, server = 'en'): ComputedRef<string> {
  // `vnode.el` is set during setup only when the component hydrates server markup.
  const unknown = ref(typeof window === 'undefined' || !!getCurrentInstance()?.vnode.el)
  onMounted(() => (unknown.value = false))
  return computed(() => given() ?? (unknown.value ? server : new Intl.DateTimeFormat().resolvedOptions().locale))
}
