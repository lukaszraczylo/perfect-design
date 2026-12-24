import { defineComponent, provide } from 'vue'
import { FIELD_CONTEXT_KEY, type FieldContext } from './useFieldContext'

/** Hides a surrounding `Field` from the controls a component renders for its own use. */
export default defineComponent({
  name: 'FieldIsolate',
  setup(_, { slots }) {
    provide(FIELD_CONTEXT_KEY, null as unknown as FieldContext)
    return () => slots.default?.()
  },
})
