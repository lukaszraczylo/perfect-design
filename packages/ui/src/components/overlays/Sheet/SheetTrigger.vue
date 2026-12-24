<script setup lang="ts">
import { DialogTrigger as RekaTrigger, type DialogTriggerProps } from 'reka-ui'

export type SheetTriggerProps = DialogTriggerProps

const props = defineProps<SheetTriggerProps>()
</script>

<template>
  <RekaTrigger data-slot="sheet-trigger" v-bind="props">
    <slot />
  </RekaTrigger>
</template>
