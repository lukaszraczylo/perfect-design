import { computed } from 'vue'
import { useFormReset, useResetModel, type ResetTarget } from '../Field/useFormReset'

/**
 * `useFormReset` for a choice control. `restore` puts a value back and emits it; the returned function marks a user edit,
 * call it before `update:modelValue`. A component with a fragment root reports a text anchor, so the form is looked up
 * from the first element after it.
 */
export function useChoiceReset(control: () => Node | null | undefined, model: () => unknown, restore: (target: ResetTarget) => void) {
  const bound = useResetModel(model)
  const element = computed(() => {
    let node = control() ?? null
    while (node && !(node instanceof HTMLElement)) node = node.nextSibling
    return node
  })
  useFormReset(element, restore, bound)
  return bound.sent
}
