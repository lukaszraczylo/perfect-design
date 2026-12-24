import { ref } from 'vue'
import type { ComponentDoc } from '../../../docs-types'

const items = [
  { id: 1, name: 'sample-notes.txt', size: 2048, status: 'done' },
  { id: 2, name: 'sample-report.pdf', size: 1572864, status: 'uploading', progress: 40 },
  { id: 3, name: 'sample-photo.png', size: 5242880, status: 'error', error: 'Sample error: the file is too large.' },
]
const script = `const items = ref<PromptAttachment[]>([
  { id: 1, name: 'sample-notes.txt', size: 2048, status: 'done' },
  { id: 2, name: 'sample-report.pdf', size: 1572864, status: 'uploading', progress: 40 },
  { id: 3, name: 'sample-photo.png', size: 5242880, status: 'error', error: 'Sample error: the file is too large.' },
])`

const doc: ComponentDoc = {
  name: 'PromptAttachments',
  group: 'forms',
  subgroup: 'File and media',
  summary: 'Files attached to a prompt, with size, upload status and progress, remove and retry.',
  description:
    'Use `PromptAttachments` in the `header` slot of `PromptInput` to show what will be sent. It only displays: take files with `attachable` on `PromptInput` (button, paste and drop) or with `FileDropzone`, upload them in the app and pass the state in `items`.',
  status: 'stable',
  props: [
    { name: 'items', type: '{ id, name, size?, status?, progress?, error? }[]', default: '[]', description: "Files in display order. `status` is `'pending'` (default), `'uploading'`, `'done'` or `'error'`; `progress` is 0 to 100, without it the bar is indeterminate." },
    { name: 'locale', type: 'string', description: 'BCP 47 locale for sizes. Falls back to `ConfigProvider`, then `en`.' },
    { name: 'labels', type: 'Partial<PromptAttachmentsLabels>', description: 'Replaces built-in text: `list`, `remove`, `retry`, `progress` (`{name}`), `pending`, `uploading`, `done`, `error` and `announcement` (`{name}: {status}`).' },
    { name: 'class', type: 'string | object | array', description: 'Merged last with tailwind-merge.' },
  ],
  emits: [
    { name: 'remove', payload: '[item: PromptAttachment]', description: 'Remove was pressed.' },
    { name: 'retry', payload: '[item: PromptAttachment]', description: 'Retry was pressed on a failed file.' },
  ],
  examples: [
    {
      title: 'In a prompt',
      description: 'Put it in the `header` slot of `PromptInput`.',
      code: `<PromptInput class="max-w-xl" aria-label="Message" placeholder="Write a message">
  <template #header>
    <PromptAttachments :items="items" @remove="remove" @retry="retry" />
  </template>
</PromptInput>`,
      script: `${script}\nconst remove = (item: PromptAttachment) => (items.value = items.value.filter((i) => i.id !== item.id))\nconst retry = (item: PromptAttachment) => (items.value = items.value.map((i) => (i.id === item.id ? { ...i, status: 'uploading' } : i)))`,
      state: () => {
        const list = ref(items)
        const remove = (item: { id: number }) => (list.value = list.value.filter((i) => i.id !== item.id))
        const retry = (item: { id: number }) => (list.value = list.value.map((i) => (i.id === item.id ? { ...i, status: 'uploading' } : i)))
        return { items: list, remove, retry }
      },
    },
    {
      title: 'States on their own',
      description: 'Every status is written out with an icon. `error` adds the reason and a retry button.',
      code: `<PromptAttachments :items="items" />`,
      script,
      state: () => ({ items }),
    },
  ],
  a11y: [
    'A list named "Attachments"; remove and retry buttons name their file and are at least 24px.',
    'Status is text plus an icon. An uploading file has a named progress bar.',
    'One polite `role="status"` region announces new files and status changes, not every progress step.',
    'After a removal focus moves to the next remove button, or to the prompt when the list is empty.',
  ],
  requires: ['Throws a ContractError when a file has no `id`, when two files share an `id`, or when a file has an empty `name`.'],
  llmNotes: [
    'Render it in the `header` slot of `PromptInput` with `attachable` on the prompt; add `@attach` files to `items`, keep uploading in the app and pass `status` and `progress`.',
    'Handle `remove` and `retry` by changing `items`; the component holds no files.',
  ],
  related: ['PromptInput', 'FileDropzone', 'Progress'],
}
export default doc
