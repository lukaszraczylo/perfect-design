<script setup lang="ts">
import { AlertDialogTrigger as RekaTrigger, type AlertDialogTriggerProps as RekaAlertDialogTriggerProps } from 'reka-ui'

export type AlertDialogTriggerProps = RekaAlertDialogTriggerProps

const props = defineProps<AlertDialogTriggerProps>()
</script>

<template>
  <RekaTrigger data-slot="alert-dialog-trigger" v-bind="props">
    <slot />
  </RekaTrigger>
</template>
