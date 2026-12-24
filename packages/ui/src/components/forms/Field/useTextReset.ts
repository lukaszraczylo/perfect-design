import type { Ref } from 'vue'
import { useFormReset, type ResetModel } from './useFormReset'

type TextControl = HTMLInputElement | HTMLTextAreaElement

/** `useFormReset` for a single text control: restores the model and what the control shows. */
export function useTextReset<T>(el: Ref<TextControl | null | undefined>, model: Ref<T>, initial: T, changed: (value: T) => void, bound?: ResetModel) {
  useFormReset(
    el,
    (target) => {
      const start = target ? ((target.value ?? '') as T) : initial
      if (model.value !== start) {
        model.value = start
        changed(start)
      }
      // The browser falls back to the value attribute, which is not what the control shows.
      const node = el.value
      if (node && node.type !== 'file') node.value = String(start)
    },
    bound,
  )
}
