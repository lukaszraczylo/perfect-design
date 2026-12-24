<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { cn } from '../../../lib/cn'
import { violation } from '../../../lib/contract'
import { hasModifier, isRtl } from '../../../lib/direction'
import { fillTemplate } from '../../../lib/plural'
import { focusRing } from '../../../lib/styles'
import type { BaseProps } from '../../../lib/types'
import { useRowFocus } from '../../forms/PromptAttachments/useRowFocus'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import IconButton from '../../primitives/IconButton/IconButton.vue'
import { hasText, useMountedCheck } from '../_shared/contract'
import { useDateLocale } from '../_shared/dateLocale'
import { groupByDate, type ConversationGroupKey } from './groups'
import { deleteIcon, renameIcon } from './icons'

export interface Conversation {
  /** Unique, stable id. */
  id: string | number
  /** Title, also the name of the item's button. */
  title: string
  /** Last change: a Date, epoch milliseconds or an ISO date string. Decides the date group. */
  updatedAt: string | number | Date
}

export interface ConversationListLabels {
  list: string
  empty: string
  today: string
  yesterday: string
  week: string
  month: string
  older: string
  rename: string
  delete: string
}

export interface ConversationListProps extends BaseProps {
  /** The conversations, in the order to show them inside each date group (usually newest first). */
  items?: readonly Conversation[] | null
  /** Id of the open conversation (`v-model:selected`). Uncontrolled when omitted. */
  selected?: string | number | null
  /** Show a rename button on each item; it emits `rename`. */
  renamable?: boolean
  /** Show a delete button on each item; it emits `delete`. */
  deletable?: boolean
  /** The reference time for the date groups. With it they render at once (server-safe); without it the clock is read after mount. */
  now?: Date | string | number
  /** IANA time zone for the date groups. Falls back to `ConfigProvider`, then `UTC` until mount and the viewer's zone after. */
  timeZone?: string
  /** Heading level of the date groups, 2 to 6. */
  headingLevel?: 2 | 3 | 4 | 5 | 6
  /** Text overrides. */
  labels?: Partial<ConversationListLabels>
}

const DEFAULT_LABELS: ConversationListLabels = {
  list: 'Conversations',
  empty: 'No conversations yet',
  today: 'Today',
  yesterday: 'Yesterday',
  week: 'Previous 7 days',
  month: 'Previous 30 days',
  older: 'Older',
  rename: 'Rename {title}',
  delete: 'Delete {title}',
}
const REFRESH_MS = 60_000
const ROW = '[data-slot="conversation-list-item"]'
const ITEM = '[data-slot="conversation-list-item-button"]'

const props = withDefaults(defineProps<ConversationListProps>(), {
  items: () => [],
  selected: undefined,
  renamable: false,
  deletable: false,
  now: undefined,
  timeZone: undefined,
  headingLevel: 3,
  labels: undefined,
})
const emit = defineEmits<{
  'update:selected': [id: string | number]
  /** Rename was asked for. */
  rename: [item: Conversation]
  /** Delete was asked for. The list does not remove anything itself. */
  delete: [item: Conversation]
}>()
const slots = defineSlots<{
  actions?(props: { item: Conversation; selected: boolean; tabindex: 0 | -1; rename: () => void; remove: () => void }): unknown
  empty?(): unknown
}>()

const uid = useId()
const provided = useConfigLabels('conversationList', DEFAULT_LABELS)
const text = computed<ConversationListLabels>(() => ({ ...provided.value, ...props.labels }))
const list = computed<readonly Conversation[]>(() => (Array.isArray(props.items) ? props.items.filter((i) => i && typeof i === 'object') : []))
const level = computed(() => (Number.isInteger(props.headingLevel) && props.headingLevel >= 2 && props.headingLevel <= 6 ? props.headingLevel : 3))

useMountedCheck(() => {
  const seen = new Set<string | number>()
  list.value.forEach((item, i) => {
    if (item.id === undefined || item.id === null || item.id === '') violation('ConversationList', 'requires-item-id', `conversation ${i + 1} needs an \`id\` that is unique in \`items\`.`)
    else if (seen.has(item.id)) violation('ConversationList', 'requires-unique-item-id', `ids must be unique, but ${JSON.stringify(item.id)} appears twice (conversation ${i + 1}).`)
    seen.add(item.id)
    if (!hasText(item.title)) violation('ConversationList', 'requires-item-title', `conversation ${i + 1} needs a non-empty \`title\`; it names the button.`)
  })
}, [() => props.items])

const dateLocale = useDateLocale(props)
const clock = ref<Date | null>(null)
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  clock.value = new Date()
  timer = setInterval(() => (clock.value = new Date()), REFRESH_MS)
})
onBeforeUnmount(() => clearInterval(timer))
const reference = computed(() => {
  const given = props.now === undefined ? null : new Date(props.now)
  return given && !Number.isNaN(given.getTime()) ? given : clock.value
})

interface Group {
  key: ConversationGroupKey | 'all'
  items: readonly Conversation[]
}
// Before the clock is known (server render without `now`) the list is flat, so server and client agree.
const groups = computed<Group[]>(() => {
  if (!list.value.length) return []
  return reference.value ? groupByDate(list.value, reference.value, dateLocale.timeZone.value) : [{ key: 'all', items: list.value }]
})

const own = ref<string | number | null>(null)
const current = computed(() => (props.selected !== undefined ? props.selected : own.value))
watch(
  () => props.selected,
  (selected) => {
    if (selected === undefined) own.value = null
  },
)
function select(item: Conversation) {
  own.value = item.id
  emit('update:selected', item.id)
}

// One tab stop: the last focused item, else the selected one, else the first.
const focusedId = ref<string | number | null>(null)
watch(current, () => (focusedId.value = null))
const tabId = computed(() => {
  const ordered = groups.value.flatMap((g) => g.items)
  const known = (id: string | number | null | undefined) => ordered.some((i) => i.id === id)
  return known(focusedId.value) ? focusedId.value : known(current.value) ? current.value : ordered[0]?.id
})

const root = ref<HTMLElement | null>(null)
useRowFocus(root, () => list.value.map((i) => i.id).join('\n'), ROW, ITEM)

function onKeydown(event: KeyboardEvent) {
  if (event.defaultPrevented || hasModifier(event)) return
  const target = event.target as HTMLElement
  const row = target.closest<HTMLElement>(ROW)
  if (!row || target.matches('input, textarea, select, [contenteditable]')) return
  const rtl = isRtl(root.value)
  const forward = event.key === (rtl ? 'ArrowLeft' : 'ArrowRight')
  const backward = event.key === (rtl ? 'ArrowRight' : 'ArrowLeft')
  const button = row.querySelector<HTMLElement>(ITEM)
  const actions = [...row.querySelectorAll<HTMLElement>('[data-slot="conversation-list-actions"] :is(button, a[href])')]
  let next: HTMLElement | undefined | null
  if (target === button) {
    const all = [...root.value!.querySelectorAll<HTMLElement>(ITEM)]
    const at = all.indexOf(button)
    if (event.key === 'ArrowDown') next = all[at + 1] ?? button
    else if (event.key === 'ArrowUp') next = all[at - 1] ?? button
    else if (event.key === 'Home') next = all[0]
    else if (event.key === 'End') next = all[all.length - 1]
    else if (forward) next = actions[0]
  } else {
    const at = actions.indexOf(target)
    if (forward) next = actions[at + 1]
    else if (backward) next = actions[at - 1] ?? button
  }
  if (!next) return
  event.preventDefault()
  next.focus()
}

const itemClass = cn('line-clamp-2 min-h-9 min-w-0 flex-1 break-words rounded-md border border-transparent px-2 py-1.5 text-start pointer-coarse:min-h-11', focusRing)
const actionsClass = 'flex shrink-0 items-center gap-1 pe-1 opacity-0 group-hover/conversation:opacity-100 group-focus-within/conversation:opacity-100 pointer-coarse:opacity-100 forced-colors:opacity-100'
// A plain function, not computed: slots are not reactive.
const hasActions = () => !!slots.actions || props.renamable || props.deletable
</script>

<template>
  <div ref="root" data-slot="conversation-list" role="group" :aria-label="text.list" :class="cn('flex w-full min-w-0 flex-col gap-3 text-sm', props.class)" @keydown="onKeydown">
    <div v-if="!groups.length" data-slot="conversation-list-empty" class="rounded-md border border-dashed p-4 text-center text-muted-foreground">
      <slot name="empty">{{ text.empty }}</slot>
    </div>
    <div v-for="group in groups" :key="group.key" data-slot="conversation-list-group" class="min-w-0">
      <component :is="`h${level}`" v-if="group.key !== 'all'" :id="`${uid}-${group.key}`" data-slot="conversation-list-group-title" class="m-0 mb-1 px-2 text-xs font-medium text-muted-foreground">{{ text[group.key] }}</component>
      <ul role="list" :aria-labelledby="group.key === 'all' ? undefined : `${uid}-${group.key}`" class="m-0 flex min-w-0 list-none flex-col gap-0.5 p-0">
        <li
          v-for="item in group.items"
          :key="item.id"
          data-slot="conversation-list-item"
          :data-key="item.id"
          :data-selected="item.id === current ? '' : undefined"
          class="group/conversation flex min-w-0 items-center gap-1 rounded-md"
          :class="item.id === current ? 'bg-accent font-medium text-accent-foreground' : 'hover:bg-muted'"
          @focusin="focusedId = item.id"
        >
          <button
            type="button"
            data-slot="conversation-list-item-button"
            :aria-current="item.id === current ? 'true' : undefined"
            :tabindex="item.id === tabId ? 0 : -1"
            :class="[itemClass, item.id === current && 'forced-colors:border-[Highlight]']"
            @click="select(item)"
          >
            <bdi>{{ item.title }}</bdi>
          </button>
          <div v-if="hasActions()" data-slot="conversation-list-actions" :class="actionsClass">
            <slot name="actions" :item="item" :selected="item.id === current" :tabindex="item.id === tabId ? 0 : -1" :rename="() => emit('rename', item)" :remove="() => emit('delete', item)">
              <IconButton v-if="renamable" size="xs" :icon="renameIcon" :label="fillTemplate(text.rename, { title: item.title })" :tabindex="item.id === tabId ? 0 : -1" @click="emit('rename', item)" />
              <IconButton v-if="deletable" size="xs" :icon="deleteIcon" :label="fillTemplate(text.delete, { title: item.title })" :tabindex="item.id === tabId ? 0 : -1" @click="emit('delete', item)" />
            </slot>
          </div>
        </li>
      </ul>
    </div>
  </div>
</template>
