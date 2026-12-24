<script setup lang="ts">
import { shallowRef } from 'vue'
import { PopoverTrigger as RekaTrigger, type PopoverTriggerProps as RekaPopoverTriggerProps } from 'reka-ui'
import { useCheckedTrigger } from '../triggerCheck'

export type PopoverTriggerProps = RekaPopoverTriggerProps

const props = defineProps<PopoverTriggerProps>()
// A function ref keeps the reka instance type out of the emitted declarations.
const trigger = shallowRef<unknown>(null)
const setRef = (el: unknown) => (trigger.value = el)
useCheckedTrigger('PopoverTrigger', () => trigger.value, 'Give an icon-only trigger an `aria-label`, or add visible text.')
</script>

<template>
  <RekaTrigger :ref="setRef" data-slot="popover-trigger" v-bind="props">
    <slot />
  </RekaTrigger>
</template>
