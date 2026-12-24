import { computed, getCurrentInstance, onMounted, ref, type ComputedRef } from 'vue'

/** True on the server and until hydration ends, when the browser's settings must not be read. */
function useDeviceUnknown() {
  // `vnode.el` is set during setup only when the component hydrates server markup.
  const unknown = ref(typeof window === 'undefined' || !!getCurrentInstance()?.vnode.el)
  onMounted(() => (unknown.value = false))
  return unknown
}

/**
 * The locale to format with: the given one, else the browser's. Server render and hydration use English, because the
 * server cannot know the browser's locale and both sides must produce the same text.
 */
export function useShownLocale(given: () => string | undefined): ComputedRef<string> {
  const unknown = useDeviceUnknown()
  return computed(() => given() ?? (unknown.value ? 'en' : new Intl.DateTimeFormat().resolvedOptions().locale))
}

/** The time zone to format with: the given one, else the browser's, with UTC for the server render and hydration. */
export function useShownZone(given: () => string | undefined): ComputedRef<string> {
  const unknown = useDeviceUnknown()
  return computed(() => given() ?? (unknown.value ? 'UTC' : new Intl.DateTimeFormat().resolvedOptions().timeZone))
}
