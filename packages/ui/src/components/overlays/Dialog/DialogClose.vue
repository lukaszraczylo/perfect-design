<script setup lang="ts">
import { DialogClose as RekaClose, type DialogCloseProps as RekaDialogCloseProps } from 'reka-ui'

export type DialogCloseProps = RekaDialogCloseProps

const props = defineProps<DialogCloseProps>()
</script>

<template>
  <RekaClose data-slot="dialog-close" v-bind="props">
    <slot />
  </RekaClose>
</template>
