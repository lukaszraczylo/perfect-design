<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { cn } from '../../../lib/cn'
import { violation } from '../../../lib/contract'
import { faCircleCheck, faCircleExclamation, faClockRotateLeft, faRotateRight, faXmark } from '../../../lib/icons'
import { fillTemplate } from '../../../lib/plural'
import type { BaseProps } from '../../../lib/types'
import { hasText, useMountedCheck } from '../../data-display/_shared/contract'
import { useConfig, useConfigLabels } from '../../layout/ConfigProvider/config'
import Icon from '../../primitives/Icon/Icon.vue'
import IconButton from '../../primitives/IconButton/IconButton.vue'
import Progress from '../../primitives/Progress/Progress.vue'
import Spinner from '../../primitives/Spinner/Spinner.vue'
import { formatFileSize } from './size'
import { useRowFocus } from './useRowFocus'

export type PromptAttachmentStatus = 'pending' | 'uploading' | 'done' | 'error'

export interface PromptAttachment {
  /** Unique, stable id. */
  id: string | number
  /** File name. */
  name: string
  /** Size in bytes. */
  size?: number
  /** Upload state. Unknown or missing values read as `pending`. */
  status?: PromptAttachmentStatus
  /** Upload progress, 0 to 100. Without it the bar is indeterminate. */
  progress?: number | null
  /** Why the upload failed. */
  error?: string
}

export interface PromptAttachmentsLabels {
  list: string
  remove: string
  retry: string
  pending: string
  uploading: string
  done: string
  error: string
  progress: string
  announcement: string
}

export interface PromptAttachmentsProps extends BaseProps {
  /** The files, in the order to show them. */
  items?: readonly PromptAttachment[] | null
  /** BCP 47 locale for sizes. Falls back to `ConfigProvider`, then `en`. */
  locale?: string
  /** Text overrides. */
  labels?: Partial<PromptAttachmentsLabels>
}

const DEFAULT_LABELS: PromptAttachmentsLabels = {
  list: 'Attachments',
  remove: 'Remove {name}',
  retry: 'Retry {name}',
  pending: 'Waiting',
  uploading: 'Uploading',
  done: 'Uploaded',
  error: 'Upload failed',
  progress: 'Uploading {name}',
  announcement: '{name}: {status}',
}
const STATUSES: readonly PromptAttachmentStatus[] = ['pending', 'uploading', 'done', 'error']

const props = withDefaults(defineProps<PromptAttachmentsProps>(), { items: () => [], locale: undefined, labels: undefined })
const emit = defineEmits<{
  /** A file's remove button was pressed. */
  remove: [item: PromptAttachment]
  /** A failed file's retry button was pressed. */
  retry: [item: PromptAttachment]
}>()

const config = useConfig()
const provided = useConfigLabels('promptAttachments', DEFAULT_LABELS)
const text = computed<PromptAttachmentsLabels>(() => ({ ...provided.value, ...props.labels }))
const locale = computed(() => props.locale ?? config.value.locale ?? 'en')
const list = computed<readonly PromptAttachment[]>(() => (Array.isArray(props.items) ? props.items : []))

useMountedCheck(() => {
  const seen = new Set<string | number>()
  list.value.forEach((item, i) => {
    if (item?.id === undefined || item.id === null || item.id === '') violation('PromptAttachments', 'requires-item-id', `file ${i + 1} needs an \`id\` that is unique in \`items\`.`)
    else if (seen.has(item.id)) violation('PromptAttachments', 'requires-unique-item-id', `ids must be unique, but ${JSON.stringify(item.id)} appears twice (file ${i + 1}).`)
    seen.add(item?.id)
    if (!hasText(item?.name)) violation('PromptAttachments', 'requires-item-name', `file ${i + 1} needs a non-empty \`name\`; it names the remove and retry buttons.`)
  })
}, [() => props.items])

const rows = computed(() =>
  list.value.map((item, index) => {
    const status: PromptAttachmentStatus = STATUSES.includes(item.status as PromptAttachmentStatus) ? item.status! : 'pending'
    const values = { name: item.name ?? '' }
    return {
      item,
      key: String(item.id ?? index),
      status,
      statusText: text.value[status],
      size: formatFileSize(item.size, locale.value),
      removeLabel: fillTemplate(text.value.remove, values),
      retryLabel: fillTemplate(text.value.retry, values),
      progressLabel: fillTemplate(text.value.progress, values),
    }
  }),
)

const announcement = ref('')
watch(
  () => rows.value.map((r) => [r.key, r.status] as const),
  (next, previous) => {
    const before = new Map(previous)
    const changed = rows.value.filter((r) => before.get(r.key) !== r.status)
    if (changed.length) announcement.value = changed.map((r) => fillTemplate(text.value.announcement, { name: r.item.name, status: r.statusText })).join('. ')
  },
)

const root = ref<HTMLElement | null>(null)
useRowFocus(
  root,
  () => rows.value.map((r) => r.key).join('\n'),
  '[data-slot="prompt-attachments-item"]',
  '[data-slot="prompt-attachments-remove"]',
  () => root.value?.closest('[data-slot="prompt-input"]')?.querySelector('textarea'),
)
</script>

<template>
  <div ref="root" data-slot="prompt-attachments" :class="cn('min-w-0', props.class)">
    <ul v-if="rows.length" data-slot="prompt-attachments-list" role="list" :aria-label="text.list" class="m-0 flex min-w-0 list-none flex-wrap gap-2 p-0">
      <li
        v-for="row in rows"
        :key="row.key"
        data-slot="prompt-attachments-item"
        :data-key="row.key"
        :data-status="row.status"
        class="flex w-full min-w-0 items-center gap-2 rounded-md border bg-card px-2 py-1 text-xs text-card-foreground sm:w-64"
      >
        <span data-slot="prompt-attachments-icon" aria-hidden="true" class="inline-flex shrink-0" :class="row.status === 'error' ? 'text-destructive' : 'text-muted-foreground'">
          <Spinner v-if="row.status === 'uploading'" decorative size="sm" />
          <Icon v-else :icon="row.status === 'done' ? faCircleCheck : row.status === 'error' ? faCircleExclamation : faClockRotateLeft" />
        </span>
        <div class="grid min-w-0 flex-1 gap-0.5">
          <span data-slot="prompt-attachments-name" class="min-w-0 break-all font-medium"><bdi>{{ row.item.name }}</bdi></span>
          <span data-slot="prompt-attachments-meta" class="flex flex-wrap gap-x-2 text-muted-foreground">
            <span v-if="row.size" class="tabular-nums">{{ row.size }}</span>
            <span data-slot="prompt-attachments-status" :class="row.status === 'error' ? 'text-destructive' : undefined">{{ row.statusText }}</span>
          </span>
          <span v-if="row.status === 'error' && row.item.error" data-slot="prompt-attachments-error" class="break-words text-destructive">{{ row.item.error }}</span>
          <Progress v-if="row.status === 'uploading'" size="xs" :model-value="row.item.progress ?? null" :label="row.progressLabel" />
        </div>
        <IconButton v-if="row.status === 'error'" data-slot="prompt-attachments-retry" size="xs" :icon="faRotateRight" :label="row.retryLabel" @click="emit('retry', row.item)" />
        <IconButton data-slot="prompt-attachments-remove" size="xs" :icon="faXmark" :label="row.removeLabel" @click="emit('remove', row.item)" />
      </li>
    </ul>
    <span data-slot="prompt-attachments-announcement" role="status" class="sr-only">{{ announcement }}</span>
  </div>
</template>
