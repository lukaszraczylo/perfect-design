import { computed, getCurrentInstance, reactive, shallowRef, useId, watch } from 'vue'
import { cloneValue, getPath, leafPaths, sameValue, setPath } from './paths'

/** Field path to message. Empty, `null` and `undefined` messages count as no error. */
export type FormErrors = Record<string, string | null | undefined>

export interface UseFormOptions<T extends object> {
  /** Starting values. They are copied and never changed. */
  initialValues: T
  /** Returns the errors for a copy of the values, directly or as a promise. Put a schema library behind it. */
  validate?: (values: T) => FormErrors | null | undefined | void | Promise<FormErrors | null | undefined | void>
  /** Runs after a submit passes validation, with a copy of the values. A `@submit` listener on `Form` replaces it. */
  onSubmit?: (values: T) => unknown
}

/** `v-bind` for the `Field` of one path. */
export interface FormFieldBinding {
  id: string
  error: string | undefined
}

/** `v-bind` for the control of one path. */
export interface FormControlBinding<V> {
  modelValue: V
  // Controls emit narrower or wider types than the stored value.
  'onUpdate:modelValue': (value: any) => void
  name: string
}

export interface UseFormReturn<T extends object> {
  values: T
  /** Errors of `validate` and `setErrors` by path. A `setErrors` message wins. */
  readonly errors: Readonly<Record<string, string>>
  /** Paths the user changed through `control()`, plus every path a submit tried. */
  readonly touched: Readonly<Record<string, boolean>>
  /** Whether the values differ from the initial (or last `reset`) values. */
  readonly dirty: boolean
  readonly submitting: boolean
  readonly submitCount: number
  /** Whether an `onSubmit` option exists. */
  readonly hasSubmitHandler: boolean
  /** Element id of the control for a path. */
  fieldId: (path: string) => string
  field: (path: string) => FormFieldBinding
  control: {
    <K extends keyof T & string>(path: K): FormControlBinding<T[K]>
    (path: string): FormControlBinding<any>
  }
  /** Replaces the outside (server) errors. Each one goes away when its value changes or on the next submit. */
  setErrors: (errors: FormErrors) => void
  /** Restores the initial values, or makes `values` the new initial ones, and clears all state. */
  reset: (values?: T) => void
  /**
   * Validates, then runs `handler` or the `onSubmit` option. Resolves `true` when it ran and left no errors.
   * A call while one runs resolves `false`. Rejects when `validate` or the handler rejects.
   */
  submit: (handler?: (values: T) => unknown) => Promise<boolean>
}

let outside = 0

const messages = (errors: FormErrors | null | undefined | void): Record<string, string> =>
  Object.fromEntries(Object.entries(errors ?? {}).filter((entry): entry is [string, string] => !!entry[1]))

/**
 * State for one form. Nothing is validated before the first submit; after it, every change of a value validates
 * again. Call it in `setup`, so the field ids match between server and browser.
 */
export function useForm<T extends object>(options: UseFormOptions<T>): UseFormReturn<T> {
  const uid = getCurrentInstance() ? useId() : `pd-${++outside}`
  const initial = shallowRef(cloneValue(options.initialValues))
  const values = reactive(cloneValue(initial.value)) as T
  const touched = reactive<Record<string, boolean>>({})
  const checked = shallowRef<Record<string, string>>({})
  const external = shallowRef<Record<string, string>>({})
  // The value each outside error was reported for.
  let reported = new Map<string, unknown>()
  // A result counts only while no newer validation or reset has started.
  let latest = 0
  let resets = 0
  let validatingSubmit = false

  const errors = computed<Record<string, string>>(() => ({ ...checked.value, ...external.value }))
  const dirty = computed(() => !sameValue(values, initial.value))
  const state = reactive({ submitting: false, submitCount: 0 })

  const validate = async () => messages(await options.validate?.(cloneValue(values)))

  async function revalidate() {
    const mine = ++latest
    try {
      const found = await validate()
      if (mine === latest) checked.value = found
    } catch (error) {
      console.error('[perfect-design] useForm: `validate` failed', error)
    }
  }

  function dropAnswered() {
    const stale = Object.keys(external.value).filter((path) => !sameValue(getPath(values, path), reported.get(path)))
    if (stale.length) external.value = Object.fromEntries(Object.entries(external.value).filter(([path]) => !stale.includes(path)))
  }

  watch(
    () => values,
    () => {
      dropAnswered()
      if (validatingSubmit) latest++
      else if (state.submitCount > 0) void revalidate()
    },
    { deep: true },
  )

  function setErrors(next: FormErrors) {
    external.value = messages(next)
    reported = new Map(Object.keys(external.value).map((path) => [path, cloneValue(getPath(values, path))]))
  }

  function reset(next?: T) {
    if (next) initial.value = cloneValue(next)
    latest++
    resets++
    const target = values as Record<string, unknown>
    for (const key of Object.keys(target)) if (!(key in initial.value)) delete target[key]
    Object.assign(target, cloneValue(initial.value))
    for (const key of Object.keys(touched)) delete touched[key]
    checked.value = {}
    external.value = {}
    state.submitCount = 0
  }

  async function submit(handler?: (values: T) => unknown): Promise<boolean> {
    if (state.submitting) return false
    state.submitting = true
    const started = resets
    try {
      state.submitCount++
      external.value = {}
      let found: Record<string, string>
      let mine: number
      validatingSubmit = true
      try {
        do {
          mine = ++latest
          found = await validate()
          if (started !== resets) return false
        } while (mine !== latest)
      } finally {
        validatingSubmit = false
      }
      checked.value = found
      for (const path of [...leafPaths(values), ...Object.keys(found)]) touched[path] = true
      if (Object.keys(found).length) return false
      // Click and event objects arrive here when `submit` is bound straight to a listener.
      const run = typeof handler === 'function' ? handler : options.onSubmit
      await run?.(cloneValue(values))
      return !Object.keys(errors.value).length
    } finally {
      state.submitting = false
    }
  }

  const fieldId = (path: string) => `${uid}-${path}`

  return reactive({
    values,
    errors,
    touched,
    dirty,
    submitting: computed(() => state.submitting),
    submitCount: computed(() => state.submitCount),
    hasSubmitHandler: !!options.onSubmit,
    fieldId,
    field: (path: string): FormFieldBinding => ({ id: fieldId(path), error: errors.value[path] }),
    control: (path: string): FormControlBinding<any> => ({
      modelValue: getPath(values, path),
      'onUpdate:modelValue': (value: unknown) => {
        touched[path] = true
        setPath(values, path, value)
      },
      name: path,
    }),
    setErrors,
    reset,
    submit,
  }) as unknown as UseFormReturn<T>
}
