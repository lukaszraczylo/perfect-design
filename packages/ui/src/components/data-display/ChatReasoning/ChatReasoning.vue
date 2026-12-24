<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { cn } from '../../../lib/cn'
import { faLightbulb } from '../../../lib/icons'
import { pluralText } from '../../../lib/plural'
import type { BaseProps } from '../../../lib/types'
import TypingIndicator from '../../feedback/TypingIndicator/TypingIndicator.vue'
import { useConfig, useConfigLabels } from '../../layout/ConfigProvider/config'
import Icon from '../../primitives/Icon/Icon.vue'
import ChatDisclosure from '../ChatTool/ChatDisclosure.vue'
import { useOpenState } from '../ChatTool/useOpenState'

export interface ChatReasoningLabels {
  title: string
  streaming: string
  thoughtFor: string
  thoughtForOne?: string
}

export interface ChatReasoningProps extends BaseProps {
  /** The reasoning as plain text; line breaks are kept. The default slot replaces it. */
  text?: string
  /** The reasoning is still arriving. */
  streaming?: boolean
  /** How long it took, in seconds. */
  duration?: number
  /** Header text for a finished block, instead of the one built from `duration`. */
  durationLabel?: string
  /** Whether the text is shown (`v-model:open`). Uncontrolled when omitted. */
  open?: boolean
  /** Initial state when uncontrolled. */
  defaultOpen?: boolean
  /** BCP 47 locale for the duration. Falls back to `ConfigProvider`, then `en`. */
  locale?: string
  /** Text overrides. */
  labels?: Partial<ChatReasoningLabels>
}

const DEFAULT_LABELS = { title: 'Reasoning', streaming: 'Thinking', thoughtFor: 'Thought for {count} seconds', thoughtForOne: 'Thought for {count} second' }

const props = withDefaults(defineProps<ChatReasoningProps>(), {
  text: undefined,
  streaming: false,
  duration: undefined,
  durationLabel: undefined,
  open: undefined,
  defaultOpen: false,
  locale: undefined,
  labels: undefined,
})
const emit = defineEmits<{ 'update:open': [open: boolean] }>()
const slots = defineSlots<{ default?(): unknown }>()

const config = useConfig()
const provided = useConfigLabels('chatReasoning', DEFAULT_LABELS, ['thoughtFor'])
const text = computed<Record<string, string | undefined>>(() => ({ ...provided.value, ...props.labels }))
const open = useOpenState(props, (value) => emit('update:open', value))

const title = computed(() => {
  if (props.streaming) return text.value.streaming!
  if (props.durationLabel?.trim()) return props.durationLabel
  const seconds = props.duration
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) return text.value.title!
  return pluralText(text.value, 'thoughtFor', Math.max(1, Math.round(seconds)), props.locale ?? config.value.locale ?? 'en')
})

const announcement = ref('')
watch(
  () => props.streaming,
  () => (announcement.value = title.value),
)
onMounted(() => {
  if (props.streaming) announcement.value = title.value
})
</script>

<template>
  <ChatDisclosure
    v-model:open="open"
    name="chat-reasoning"
    :data-streaming="streaming ? '' : undefined"
    :expandable="!!(slots.default || props.text)"
    :busy="streaming"
    :announcement="announcement"
    :class="cn('w-full min-w-0 rounded-lg border bg-card text-sm text-card-foreground', props.class)"
  >
    <template #header>
      <Icon :icon="faLightbulb" class="shrink-0 text-muted-foreground" />
      <span data-slot="chat-reasoning-title" class="min-w-0 break-words text-muted-foreground">{{ title }}</span>
      <TypingIndicator v-if="streaming" decorative variant="plain" size="sm" class="text-muted-foreground" />
      <span class="ms-auto" />
    </template>
    <div class="min-w-0 whitespace-pre-wrap break-words text-muted-foreground">
      <slot>{{ props.text }}</slot>
    </div>
  </ChatDisclosure>
</template>
