import { onBeforeUnmount, onMounted, onUpdated, type Ref } from 'vue'
import { useFieldContext } from '../Field/useFieldContext'
import { useFormReset } from '../Field/useFormReset'

/**
 * Shows the browser's message as the `Field` error when a submit or `reportValidity` fails on `el`, and removes it once
 * the value passes. `silent` is true while the control shows a message of its own.
 */
export function useSubmitError(el: Ref<HTMLInputElement | null | undefined>, silent: () => boolean = () => false) {
  const field = useFieldContext()
  let shown = false
  function set(message: string) {
    if (!shown && !message) return
    shown = !!message
    field?.setNativeError?.(message)
  }
  const onInvalid = () => set(silent() ? '' : el.value!.validationMessage)
  const recheck = () => {
    const node = el.value
    if (shown) set(!node || !node.willValidate || node.validity.valid || silent() ? '' : node.validationMessage)
  }
  let bound: HTMLInputElement | null | undefined
  function bind() {
    if (bound === el.value) return
    bound?.removeEventListener('invalid', onInvalid)
    bound = el.value
    bound?.addEventListener('invalid', onInvalid)
    recheck()
  }
  onMounted(bind)
  onUpdated(() => {
    bind()
    recheck()
  })
  useFormReset(el, () => set(''))
  onBeforeUnmount(() => {
    bound?.removeEventListener('invalid', onInvalid)
    set('')
  })
}
