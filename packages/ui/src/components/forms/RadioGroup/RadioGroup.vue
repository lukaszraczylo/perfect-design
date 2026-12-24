<script setup lang="ts">
import { computed, provide, ref, type HTMLAttributes, watch } from 'vue'
import { RadioGroupRoot } from 'reka-ui'
import { cn } from '../../../lib/cn'
import { useInheritedDirection } from '../../../lib/use-direction'
import { useFieldControl } from '../Field/useFieldContext'
import { useRequireGroupName } from '../CheckboxCard/contract-helpers'
import { useRequiredProxy } from '../CheckboxCard/useRequiredProxy'
import { useChoiceReset } from '../CheckboxCard/useChoiceReset'
import type { ChoiceLabelPosition, ChoiceTone } from '../Checkbox/tones'
import { RADIO_GROUP_KEY } from './context'
import type { RadioGroupSize } from './variants'

export interface RadioGroupProps {
  /** Selected item value. Omit for uncontrolled use. */
  modelValue?: string | null
  /** Initial value when uncontrolled. */
  defaultValue?: string
  disabled?: boolean
  required?: boolean
  /** Marks the group invalid (aria-invalid). */
  invalid?: boolean
  orientation?: 'vertical' | 'horizontal'
  /** Size of every radio (and its label text). An item `size` wins. */
  size?: RadioGroupSize
  /** Colour of the checked state of every radio. An item `tone` wins. */
  tone?: ChoiceTone
  /** Side of the label in reading order for every item: `end` (default) or `start`. An item `labelPosition` wins. */
  labelPosition?: ChoiceLabelPosition
  /** Form field name (renders hidden inputs inside a `<form>`). */
  name?: string
  /** Loop arrow-key focus from last to first item. */
  loop?: boolean
  /** Reading direction. Unset follows the ConfigProvider, then the page around the component. */
  dir?: 'ltr' | 'rtl'
  class?: HTMLAttributes['class']
}

const props = withDefaults(defineProps<RadioGroupProps>(), {
  modelValue: undefined,
  defaultValue: undefined,
  orientation: 'vertical',
  size: undefined,
  tone: undefined,
  labelPosition: undefined,
  loop: true,
  dir: undefined,
})
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const dir = useInheritedDirection(() => props.dir)
const control = useFieldControl({ invalid: () => props.invalid, disabled: () => props.disabled, required: () => props.required })
const root = ref<{ $el: HTMLElement } | null>(null)
const inner = ref(props.defaultValue)
// reka takes `undefined` as "nothing selected", so a `null` model maps to it.
const current = computed(() => (props.modelValue === undefined ? inner.value : (props.modelValue ?? undefined)))
watch(
  () => props.modelValue,
  (v) => (inner.value = v ?? undefined),
)
function onUpdate(v: unknown) {
  inner.value = String(v)
  sent()
  emit('update:modelValue', String(v))
}
const initial = props.modelValue !== undefined ? props.modelValue : props.defaultValue
const sent = useChoiceReset(
  () => root.value?.$el,
  () => props.modelValue,
  (target) => {
    const start = (target ? target.value : initial) as string | undefined
    if ((start ?? undefined) === current.value) return
    inner.value = start ?? undefined
    sent()
    emit('update:modelValue', start as string)
  },
)
useRequiredProxy(
  () => root.value?.$el,
  () => control.required.value && !current.value,
  () => control.disabled.value,
)
useRequireGroupName('RadioGroup', () => root.value?.$el, 'Wrap it in `Field` with a `label` or in `Fieldset` with a legend, or set `aria-label` / `aria-labelledby` on the group.')
const orientation = computed(() => (props.orientation === 'horizontal' ? 'horizontal' : 'vertical'))
provide(RADIO_GROUP_KEY, { size: computed(() => props.size), tone: computed(() => props.tone), labelPosition: computed(() => props.labelPosition), disabled: computed(() => control.disabled.value) })
const classes = computed(() =>
  cn(orientation.value === 'horizontal' ? 'flex flex-wrap items-center gap-x-5 gap-y-2' : 'grid gap-2.5', props.class),
)
</script>

<template>
  <RadioGroupRoot
    ref="root"
    :dir="dir"
    data-slot="radio-group"
    :id="control.id.value"
    :model-value="current"
    :disabled="control.disabled.value"
    :required="control.required.value || undefined"
    :orientation="orientation"
    :name="name"
    :loop="loop"
    :aria-labelledby="control.labelledBy()"
    :aria-invalid="control.ariaInvalid.value"
    :aria-describedby="control.describedBy.value"
    :class="classes"
    @update:model-value="onUpdate"
  >
    <slot />
  </RadioGroupRoot>
</template>
