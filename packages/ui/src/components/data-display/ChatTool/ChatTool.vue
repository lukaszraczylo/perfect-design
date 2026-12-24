<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { cn } from '../../../lib/cn'
import { requireText } from '../../../lib/contract'
import { faCircleCheck, faCircleXmark, faClockRotateLeft } from '../../../lib/icons'
import { fillTemplate } from '../../../lib/plural'
import type { BaseProps } from '../../../lib/types'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import Icon from '../../primitives/Icon/Icon.vue'
import Spinner from '../../primitives/Spinner/Spinner.vue'
import { useMountedCheck } from '../_shared/contract'
import ChatDisclosure from './ChatDisclosure.vue'
import { useOpenState } from './useOpenState'

export type ChatToolStatus = 'pending' | 'running' | 'done' | 'error'

export interface ChatToolLabels {
  pending: string
  running: string
  done: string
  error: string
  input: string
  output: string
  announcement: string
}

export interface ChatToolProps extends BaseProps {
  /** Name of the tool, shown in the header. */
  name: string
  /** `pending` (default), `running`, `done` or `error`. Unknown values read as `pending`. */
  status?: ChatToolStatus
  /** Whether input and output are shown (`v-model:open`). Uncontrolled when omitted. */
  open?: boolean
  /** Initial state when uncontrolled. */
  defaultOpen?: boolean
  /** Text overrides. */
  labels?: Partial<ChatToolLabels>
}

const DEFAULT_LABELS: ChatToolLabels = { pending: 'Waiting', running: 'Running', done: 'Done', error: 'Failed', input: 'Input', output: 'Output', announcement: '{name}: {status}' }
const STATUSES: readonly ChatToolStatus[] = ['pending', 'running', 'done', 'error']
const ICONS = { pending: faClockRotateLeft, done: faCircleCheck, error: faCircleXmark } as const

const props = withDefaults(defineProps<ChatToolProps>(), { status: 'pending', open: undefined, defaultOpen: false, labels: undefined })
const emit = defineEmits<{ 'update:open': [open: boolean] }>()
const slots = defineSlots<{ input?(): unknown; output?(): unknown }>()

const provided = useConfigLabels('chatTool', DEFAULT_LABELS)
const text = computed<ChatToolLabels>(() => ({ ...provided.value, ...props.labels }))
const status = computed<ChatToolStatus>(() => (STATUSES.includes(props.status) ? props.status : 'pending'))
const open = useOpenState(props, (value) => emit('update:open', value))

useMountedCheck(() => requireText('ChatTool', 'name', props.name, 'It says which tool ran, for example name="search_docs".'))

const announcement = ref('')
const announce = () => (announcement.value = fillTemplate(text.value.announcement, { name: props.name, status: text.value[status.value] }))
watch(status, announce)
// A call that mounts finished is history and stays silent.
onMounted(() => {
  if (status.value === 'running') announce()
})
</script>

<template>
  <ChatDisclosure
    v-model:open="open"
    name="chat-tool"
    :data-status="status"
    :expandable="!!(slots.input || slots.output)"
    :busy="status === 'running'"
    :announcement="announcement"
    :class="cn('w-full min-w-0 rounded-lg border bg-card text-sm text-card-foreground', props.class)"
  >
    <template #header>
      <span data-slot="chat-tool-icon" aria-hidden="true" class="inline-flex shrink-0" :class="status === 'error' ? 'text-destructive' : 'text-muted-foreground'">
        <Spinner v-if="status === 'running'" decorative size="sm" />
        <Icon v-else :icon="ICONS[status]" />
      </span>
      <span data-slot="chat-tool-name" class="min-w-0 break-all font-mono">{{ name }}</span>
      <span data-slot="chat-tool-status" class="ms-auto inline-flex shrink-0 items-center gap-1 text-xs" :class="status === 'error' ? 'text-destructive' : 'text-muted-foreground'">
        {{ text[status] }}
      </span>
    </template>
    <div class="grid min-w-0 gap-3">
      <div v-if="slots.input" data-slot="chat-tool-input" class="min-w-0 break-words">
        <p class="m-0 mb-1 text-xs font-medium text-muted-foreground">{{ text.input }}</p>
        <slot name="input" />
      </div>
      <div v-if="slots.output" data-slot="chat-tool-output" class="min-w-0 break-words">
        <p class="m-0 mb-1 text-xs font-medium text-muted-foreground">{{ text.output }}</p>
        <slot name="output" />
      </div>
    </div>
  </ChatDisclosure>
</template>
