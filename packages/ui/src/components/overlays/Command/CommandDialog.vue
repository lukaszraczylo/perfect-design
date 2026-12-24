<script setup lang="ts">
import { computed, nextTick, onMounted, watch, type HTMLAttributes } from 'vue'
import { useForwardProps, type DialogRootEmits, type DialogRootProps } from 'reka-ui'
import { requireText } from '../../../lib/contract'
import Dialog from '../Dialog/Dialog.vue'
import DialogContent from '../Dialog/DialogContent.vue'
import DialogDescription from '../Dialog/DialogDescription.vue'
import DialogTitle from '../Dialog/DialogTitle.vue'
import Command from './Command.vue'
import { commandDialogWidth, normalizeCommandSize, type CommandSize } from './variants'
import { useConfigText } from '../../layout/ConfigProvider/config'

export type CommandDialogProps = DialogRootProps & { title?: string; description?: string; shouldFilter?: boolean; size?: CommandSize; class?: HTMLAttributes['class'] }

const props = withDefaults(
  defineProps<CommandDialogProps>(),
  { title: undefined, description: undefined, shouldFilter: true, size: 'md' },
)
const text = useConfigText('commandDialog', props, { title: 'Command palette', description: 'Search for a command and press Enter to run it.' })
defineOptions({ inheritAttrs: false })
const emits = defineEmits<DialogRootEmits>()
onMounted(async () => {
  await nextTick()
  requireText('CommandDialog', 'title', text.value.title, 'It is the accessible name of the dialog (shown only to screen readers).')
})
const search = defineModel<string>('search', { default: '' })

const delegated = computed(() => {
  const { title: _t, description: _d, shouldFilter: _f, size: _s, class: _c, ...rest } = props
  return rest
})
const forwarded = useForwardProps(delegated)
function onOpenChange(open: boolean) {
  if (!open) search.value = ''
  emits('update:open', open)
}
watch(
  () => props.open,
  (open) => {
    if (open === false) search.value = ''
  },
)
const sizeKey = computed(() => normalizeCommandSize(props.size))
</script>

<template>
  <Dialog v-bind="forwarded" @update:open="onOpenChange">
    <DialogContent
      v-bind="$attrs"
      :show-close="false"
      :class="['top-4 flex translate-y-0 flex-col gap-0 overflow-hidden p-0 sm:top-24 sm:max-h-[calc(100dvh-7rem)]', commandDialogWidth[sizeKey], props.class]"
    >
      <DialogTitle class="sr-only">{{ text.title }}</DialogTitle>
      <DialogDescription class="sr-only">{{ text.description }}</DialogDescription>
      <Command v-model:search="search" :should-filter="shouldFilter" :size="sizeKey" class="min-h-0">
        <slot />
      </Command>
    </DialogContent>
  </Dialog>
</template>
