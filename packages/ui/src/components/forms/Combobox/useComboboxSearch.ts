import { computed, ref, watch } from 'vue'

/**
 * Input text and typed search of a reka Combobox. reka writes the selected label into the input only when the value
 * changes, so this also writes it when the label itself appears or changes (options that load after the value).
 */
export function useComboboxSearch(config: {
  modelValue: () => string | number | null | undefined
  defaultValue: () => string | number | undefined
  labelFor: (value: unknown) => string | undefined
  /** With server search the selected option can leave the list; its last label is then kept. */
  remember: () => boolean
  emit: (term: string) => void
}) {
  const inner = ref<string | number | null | undefined>(config.defaultValue())
  watch(
    () => config.modelValue() === undefined,
    (cleared) => cleared && (inner.value = undefined),
  )
  const selected = computed(() => {
    const model = config.modelValue()
    return model === undefined ? inner.value : model
  })

  let last: { value: unknown; label: string } | undefined
  function displayValue(value: unknown): string {
    const label = config.labelFor(value)
    if (label !== undefined) {
      last = { value, label }
      return label
    }
    return config.remember() && last && last.value === value ? last.label : ''
  }

  /** What the user typed and has not been replaced by a selection or a close. */
  const query = ref('')
  const text = ref(displayValue(selected.value))
  watch(
    () => displayValue(selected.value),
    (label) => {
      if (label && !query.value) text.value = label
    },
  )

  function type(event: Event) {
    query.value = (event.target as HTMLInputElement).value
    config.emit(query.value)
  }
  function reset() {
    if (!query.value) return
    query.value = ''
    config.emit('')
  }
  function select(value: string | number | null) {
    inner.value = value
    reset()
  }

  return { inner, selected, text, query, displayValue, type, reset, select }
}
