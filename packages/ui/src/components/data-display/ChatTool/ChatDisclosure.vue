<script setup lang="ts">
import { faChevronDown } from '../../../lib/icons'
import { focusRing } from '../../../lib/styles'
import Collapsible from '../../navigation/Collapsible/Collapsible.vue'
import CollapsibleContent from '../../navigation/Collapsible/CollapsibleContent.vue'
import CollapsibleTrigger from '../../navigation/Collapsible/CollapsibleTrigger.vue'
import Icon from '../../primitives/Icon/Icon.vue'

/** Shared frame of `ChatTool` and `ChatReasoning`: header toggle, content and one polite status region. */
defineProps<{
  /** `data-slot` of the root and prefix of the part slots. */
  name: string
  open: boolean
  /** Without content the header is plain text, not a toggle. */
  expandable: boolean
  busy?: boolean
  announcement: string
}>()
defineEmits<{ 'update:open': [open: boolean] }>()

const headerClass = 'flex min-h-9 w-full min-w-0 items-center gap-2 px-3 py-2 text-start pointer-coarse:min-h-11'
</script>

<template>
  <div :data-slot="name" :aria-busy="busy ? 'true' : undefined">
    <Collapsible v-if="expandable" :open="open" @update:open="$emit('update:open', $event)">
      <CollapsibleTrigger :data-slot="`${name}-trigger`" :class="[headerClass, 'group/disclosure rounded-lg border border-transparent', focusRing]">
        <slot name="header" />
        <Icon :icon="faChevronDown" size="xs" class="shrink-0 text-muted-foreground group-data-[state=open]/disclosure:rotate-180 motion-safe:transition-transform" />
      </CollapsibleTrigger>
      <CollapsibleContent :data-slot="`${name}-content`" class="min-w-0 border-t px-3 py-2">
        <slot />
      </CollapsibleContent>
    </Collapsible>
    <div v-else :data-slot="`${name}-header`" :class="[headerClass, 'border border-transparent']">
      <slot name="header" />
    </div>
    <span :data-slot="`${name}-announcement`" role="status" class="sr-only">{{ announcement }}</span>
  </div>
</template>
