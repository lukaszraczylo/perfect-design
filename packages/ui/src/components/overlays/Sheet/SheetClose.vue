<script setup lang="ts">
import { DialogClose as RekaClose, type DialogCloseProps } from 'reka-ui'

export type SheetCloseProps = DialogCloseProps

const props = defineProps<SheetCloseProps>()
</script>

<template>
  <RekaClose data-slot="sheet-close" v-bind="props">
    <slot />
  </RekaClose>
</template>
