<script setup lang="ts">
import { shallowRef } from 'vue'
import { HoverCardTrigger as RekaTrigger, type HoverCardTriggerProps as RekaHoverCardTriggerProps } from 'reka-ui'
import { useCheckedTrigger } from '../triggerCheck'

export type HoverCardTriggerProps = RekaHoverCardTriggerProps

const props = defineProps<HoverCardTriggerProps>()
// A function ref keeps the reka instance type out of the emitted declarations.
const trigger = shallowRef<unknown>(null)
const setRef = (el: unknown) => (trigger.value = el)
// The card opens on hover and on keyboard focus, so the trigger must be a working link (with `href`) or another focusable element.
useCheckedTrigger('HoverCardTrigger', () => trigger.value, 'Give the trigger link text or an `aria-label`.', { focusable: true })
</script>

<template>
  <RekaTrigger :ref="setRef" data-slot="hover-card-trigger" v-bind="props">
    <slot />
  </RekaTrigger>
</template>
