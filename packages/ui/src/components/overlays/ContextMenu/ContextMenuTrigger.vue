<script setup lang="ts">
import { shallowRef } from 'vue'
import { ContextMenuTrigger as RekaTrigger, type ContextMenuTriggerProps as RekaContextMenuTriggerProps } from 'reka-ui'
import { useCheckedTrigger } from '../triggerCheck'

export type ContextMenuTriggerProps = RekaContextMenuTriggerProps

const props = defineProps<ContextMenuTriggerProps>()
// A function ref keeps the reka instance type out of the emitted declarations.
const trigger = shallowRef<unknown>(null)
const setRef = (el: unknown) => (trigger.value = el)
// The trigger is the area that listens for the right click, so an icon-only area needs a name for assistive tech to find it.
useCheckedTrigger('ContextMenuTrigger', () => trigger.value, 'Give an area without text an `aria-label`, or add visible text.')
</script>

<template>
  <RekaTrigger :ref="setRef" data-slot="context-menu-trigger" v-bind="props">
    <slot />
  </RekaTrigger>
</template>
