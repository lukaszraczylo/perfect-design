import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue'

/** A model value that a reset puts back; absent when the parent never replaced the model. */
export type ResetTarget = { value: unknown } | undefined

export interface ResetModel {
  model: () => unknown
  /** Call before `update:modelValue`: the prop change that answers it is the user's own edit, not new data. */
  sent: () => void
  /** The last value that came from outside since setup. */
  loaded: () => ResetTarget
}

// Arrays and objects are copied, so a change in place is still seen.
function snapshot(v: unknown): unknown {
  if (Array.isArray(v)) return [...v]
  if (v instanceof Date) return new Date(v.getTime())
  return v && Object.getPrototypeOf(v) === Object.prototype ? { ...v } : v
}

function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  if (a instanceof Date) return b instanceof Date && a.getTime() === b.getTime()
  const keys = Object.keys(a)
  if (keys.length !== Object.keys(b).length) return false
  return keys.every((k) => same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
}

export function useResetModel(model: () => unknown): ResetModel {
  let loaded: ResetTarget
  let answering = false
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(
    () => snapshot(model()),
    (value, old) => {
      if (!answering && !same(value, old)) loaded = { value }
    },
    { flush: 'sync' },
  )
  onBeforeUnmount(() => clearTimeout(timer))
  return {
    model,
    sent() {
      answering = true
      // The parent answers in a microtask; data loaded later is its own.
      clearTimeout(timer)
      timer = setTimeout(() => (answering = false))
    },
    loaded: () => loaded,
  }
}

/**
 * Calls `restore` after the form that owns `el` is reset. The browser resets only native values, so a control with a
 * model must put a value back and emit it. A reset that a listener cancels is ignored. With `bound`, `restore` gets
 * what the app set right after the reset, else the last value it loaded, else `undefined` for the value of setup.
 */
export function useFormReset(el: Ref<Element | null | undefined>, restore: (target: ResetTarget) => void, bound?: ResetModel) {
  let form: HTMLFormElement | null = null

  function onReset(event: Event) {
    const before = bound && snapshot(bound.model())
    // The event fires before the browser resets the native controls.
    setTimeout(() => {
      if (!form || event.defaultPrevented) return
      if (!bound) return restore(undefined)
      const now = snapshot(bound.model())
      restore(same(before, now) ? bound.loaded() : { value: now })
    })
  }

  onMounted(() => {
    const node = el.value
    if (!node) return
    form = (node as HTMLInputElement).form ?? node.closest('form')
    // Capture: read the model before a `@reset` handler of the app can replace it.
    form?.addEventListener('reset', onReset, true)
  })
  onBeforeUnmount(() => {
    form?.removeEventListener('reset', onReset, true)
    form = null
  })
}
