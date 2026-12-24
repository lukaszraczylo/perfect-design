<script setup lang="ts">
import { computed, useAttrs, shallowRef, type HTMLAttributes } from 'vue'
import { ListboxContent, useForwardProps, type ListboxContentProps } from 'reka-ui'
import { cn } from '../../../lib/cn'
import { useRequireAccessibleName } from '../../../lib/contract'
import { triggerElement } from '../triggerCheck'
import { useCommandSize } from './commandContext'
import { commandListVariants } from './variants'
import { useConfigText } from '../../layout/ConfigProvider/config'

export type CommandListProps = ListboxContentProps & { class?: HTMLAttributes['class']; label?: string }

const props = withDefaults(defineProps<CommandListProps>(), { label: undefined })
const text = useConfigText('commandList', props, { label: 'Results' })
const attrs = useAttrs()
const delegated = computed(() => {
  const { class: _c, label: _l, ...rest } = props
  return rest
})
const forwarded = useForwardProps(delegated)

const size = useCommandSize()
// A function ref keeps the reka instance type out of the emitted declarations.
const list = shallowRef<unknown>(null)
const setRef = (el: unknown) => (list.value = el)
useRequireAccessibleName('CommandList', () => triggerElement(list.value), 'It defaults to `label="Results"`; do not blank it, pass a descriptive `label` or `aria-labelledby` instead.')
</script>

<template>
  <ListboxContent
    :ref="setRef"
    data-slot="command-list"
    v-bind="forwarded"
    :aria-label="attrs['aria-labelledby'] ? undefined : text.label"
    :class="cn(commandListVariants({ size }), props.class)"
  >
    <div role="presentation">
      <slot />
    </div>
  </ListboxContent>
</template>
