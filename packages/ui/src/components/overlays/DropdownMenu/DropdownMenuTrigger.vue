<script setup lang="ts">
import { shallowRef } from 'vue'
import { DropdownMenuTrigger as RekaTrigger, type DropdownMenuTriggerProps as RekaDropdownMenuTriggerProps } from 'reka-ui'
import { useCheckedTrigger } from '../triggerCheck'

export type DropdownMenuTriggerProps = RekaDropdownMenuTriggerProps

const props = defineProps<DropdownMenuTriggerProps>()
// A function ref keeps the reka instance type out of the emitted declarations.
const trigger = shallowRef<unknown>(null)
const setRef = (el: unknown) => (trigger.value = el)
useCheckedTrigger('DropdownMenuTrigger', () => trigger.value, 'Give an icon-only trigger an `aria-label`, or add visible text.')
</script>

<template>
  <RekaTrigger :ref="setRef" data-slot="dropdown-menu-trigger" v-bind="props">
    <slot />
  </RekaTrigger>
</template>
