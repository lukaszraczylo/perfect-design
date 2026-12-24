import { computed, ref, watch, type WritableComputedRef } from 'vue'

/** `v-model:open` that also works uncontrolled (`open` left undefined). */
export function useOpenState(props: { open?: boolean; defaultOpen?: boolean }, emit: (open: boolean) => void): WritableComputedRef<boolean> {
  const own = ref(props.defaultOpen ?? false)
  watch(
    () => props.open,
    (open) => {
      if (open === undefined) own.value = false
    },
  )
  return computed({
    get: () => props.open ?? own.value,
    set: (open) => {
      own.value = open
      emit(open)
    },
  })
}
