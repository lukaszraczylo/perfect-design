import type { InjectionKey } from 'vue'
import type { UseFormReturn } from './useForm'

export interface FormContext {
  form: () => UseFormReturn<any> | undefined
  /** The `ErrorSummary` inside the form, so a failed submit can focus it. Returns the unregister function. */
  registerSummary: (element: () => HTMLElement | null) => () => void
}

export const FORM_CONTEXT_KEY: InjectionKey<FormContext> = Symbol('perfect-design:form')
