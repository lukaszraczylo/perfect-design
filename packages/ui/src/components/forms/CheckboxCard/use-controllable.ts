import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'

/**
 * Controlled / uncontrolled state helper. When `model()` returns `undefined` the internal value is used,
 * otherwise the parent owns the value. A model that goes back to `undefined` leaves `empty`, not the old choice.
 * `notify` is called on every user change.
 */
export function useControllable<T>(model: () => T | undefined, initial: T, notify: (value: T) => void, empty: T = initial): { value: ComputedRef<T>; set: (value: T) => void } {
  const inner = ref(initial) as Ref<T>
  const value = computed<T>(() => {
    const m = model()
    return m === undefined ? inner.value : m
  })
  watch(
    () => model() === undefined,
    (cleared) => cleared && (inner.value = empty),
  )
  function set(next: T) {
    inner.value = next
    notify(next)
  }
  return { value, set }
}
