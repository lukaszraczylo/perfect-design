import { computed, getCurrentInstance, onMounted, ref, type ComputedRef } from 'vue'

/**
 * The locale to format with: the given one, else the browser's. Server render and hydration use English, because the
 * server cannot know the browser's locale and both sides must produce the same text.
 */
export function useShownLocale(given: () => string | undefined): ComputedRef<string> {
  // `vnode.el` is set during setup only when the component hydrates server markup.
  const unknown = ref(typeof window === 'undefined' || !!getCurrentInstance()?.vnode.el)
  onMounted(() => (unknown.value = false))
  return computed(() => given() ?? (unknown.value ? 'en' : new Intl.DateTimeFormat().resolvedOptions().locale))
}
