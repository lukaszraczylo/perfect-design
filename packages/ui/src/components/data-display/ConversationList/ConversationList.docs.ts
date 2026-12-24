import { ref } from 'vue'
import type { ComponentDoc } from '../../../docs-types'

const items = [
  { id: 'a', title: 'Queue depth for Kestrel Freight', updatedAt: '2026-03-20T09:00:00Z' },
  { id: 'b', title: 'Invoice export', updatedAt: '2026-03-19T15:00:00Z' },
  { id: 'c', title: 'Key rotation steps', updatedAt: '2026-03-15T11:00:00Z' },
  { id: 'd', title: 'Release notes draft', updatedAt: '2026-02-01T11:00:00Z' },
]
const itemsScript = `const items: Conversation[] = [
  { id: 'a', title: 'Queue depth for Kestrel Freight', updatedAt: '2026-03-20T09:00:00Z' },
  { id: 'b', title: 'Invoice export', updatedAt: '2026-03-19T15:00:00Z' },
  { id: 'c', title: 'Key rotation steps', updatedAt: '2026-03-15T11:00:00Z' },
  { id: 'd', title: 'Release notes draft', updatedAt: '2026-02-01T11:00:00Z' },
]`

const doc: ComponentDoc = {
  name: 'ConversationList',
  group: 'data-display',
  subgroup: 'Chat',
  summary: 'Past conversations grouped by date, with selection, rename and delete actions and arrow-key navigation.',
  description:
    'Use `ConversationList` beside a `ChatThread` to switch between saved conversations. It groups items into Today, Yesterday, Previous 7 days, Previous 30 days and Older. It never changes `items`: handle `rename` and `delete` and pass the new list. Use `SidebarNav` for fixed app destinations.',
  status: 'stable',
  props: [
    { name: 'items', type: '{ id, title, updatedAt }[]', default: '[]', description: 'Conversations, newest first. The order is kept inside each group.' },
    { name: 'selected', type: 'string | number | null', description: 'Id of the open conversation (`v-model:selected`). Uncontrolled when omitted.' },
    { name: 'renamable', type: 'boolean', default: 'false', description: 'Show a rename button on each item.' },
    { name: 'deletable', type: 'boolean', default: 'false', description: 'Show a delete button on each item.' },
    { name: 'now', type: 'Date | string | number', description: 'Reference time for the groups. Set it for server rendering; without it the list is flat until mount.' },
    { name: 'timeZone', type: 'string', description: 'IANA time zone for the groups. Falls back to `ConfigProvider`, then `UTC` until mount and the viewer zone after.' },
    { name: 'headingLevel', type: '2 | 3 | 4 | 5 | 6', default: '3', description: 'Heading level of the group titles.' },
    { name: 'labels', type: 'Partial<ConversationListLabels>', description: 'Replaces built-in text: `list`, `empty`, `today`, `yesterday`, `week`, `month`, `older`, `rename` and `delete` (`{title}`).' },
    { name: 'class', type: 'string | object | array', description: 'Merged last with tailwind-merge.' },
  ],
  slots: [
    { name: 'actions', props: '{ item, selected, tabindex, rename, remove }', description: 'Replaces the rename and delete buttons of one item. Bind `tabindex` on the controls so the list keeps one tab stop; `rename` and `remove` emit the events.' },
    { name: 'empty', description: 'Shown when there are no conversations.' },
  ],
  emits: [
    { name: 'update:selected', payload: '[id: string | number]', description: 'An item was chosen.' },
    { name: 'rename', payload: '[item: Conversation]', description: 'Rename was asked for.' },
    { name: 'delete', payload: '[item: Conversation]', description: 'Delete was asked for.' },
  ],
  examples: [
    {
      title: 'Select a conversation',
      description: 'Arrow keys, Home and End move between items; Enter opens one.',
      code: `<ConversationList v-model:selected="selected" class="max-w-xs" :items="items" now="2026-03-20T12:00:00Z" />`,
      script: `${itemsScript}\nconst selected = ref('a')`,
      state: () => ({ items, selected: ref('a') }),
    },
    {
      title: 'Rename and delete',
      description: 'The buttons emit events. The app changes `items`; confirm before you delete stored data.',
      code: `<div class="grid max-w-xs gap-2">
  <ConversationList :items="list" now="2026-03-20T12:00:00Z" renamable deletable @rename="rename" @delete="remove" />
  <p class="text-sm text-muted-foreground">{{ note }}</p>
</div>`,
      script: `${itemsScript}\nconst list = ref(items)\nconst note = ref('')\nconst rename = (item: Conversation) => (note.value = 'Rename: ' + item.title)\nconst remove = (item: Conversation) => (list.value = list.value.filter((i) => i.id !== item.id))`,
      state: () => {
        const list = ref(items)
        const note = ref('')
        const rename = (item: { title: string }) => (note.value = 'Rename: ' + item.title)
        const remove = (item: { id: string }) => (list.value = list.value.filter((i) => i.id !== item.id))
        return { list, note, rename, remove }
      },
    },
    {
      title: 'Own actions',
      description: 'The `actions` slot replaces the built-in buttons.',
      code: `<ConversationList class="max-w-xs" :items="items" now="2026-03-20T12:00:00Z">
  <template #actions="{ item, tabindex, remove }">
    <Button size="sm" variant="ghost" :tabindex="tabindex" :aria-label="'Archive ' + item.title" @click="remove">Archive</Button>
  </template>
</ConversationList>`,
      script: itemsScript,
      state: () => ({ items }),
    },
    {
      title: 'Empty',
      description: 'Without items the list says so. The `empty` slot replaces the sentence.',
      code: `<ConversationList class="max-w-xs" :items="[]" />`,
    },
  ],
  a11y: [
    'A group named "Conversations" (or your `aria-label`); each date group is a list named by its heading.',
    'One tab stop. Up, Down, Home and End move between items; Right reaches the actions of an item and Left returns (mirrored in right-to-left).',
    'The open item has `aria-current="true"`, a heavier weight and a tinted row; forced colours draw its border.',
    'Actions fade in on hover and focus, and are always visible on touch screens and in forced colours.',
    'When the focused item is removed, focus moves to the item that takes its place.',
  ],
  requires: [
    'Throws a ContractError when an item has no `id`, when two items share an `id`, or when an item has an empty `title`.',
  ],
  llmNotes: [
    'Give every item a unique `id` and a non-empty `title`, and keep `items` newest first.',
    'Handle `rename` and `delete` in the app and pass a new `items` array; set `renamable` or `deletable` to show the buttons.',
    'Pass `now` and `time-zone` when the page is server-rendered.',
  ],
  related: ['ChatThread', 'ChatMessage', 'SidebarNav'],
}
export default doc
