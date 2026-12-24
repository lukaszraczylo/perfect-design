import { ref } from 'vue'
import type { ComponentDoc } from '../../../docs-types'

const doc: ComponentDoc = {
  name: 'ChatTool',
  group: 'data-display',
  subgroup: 'Chat',
  summary: 'One tool call in a conversation: name, status in text and icon, and collapsible input and output.',
  description:
    'Use `ChatTool` where an assistant runs a tool. The header shows the tool name and the status; input and output open on demand. Put the request in the `input` slot and the result in the `output` slot, for example with `CodeBlock` or `JsonViewer`. Without either slot the header is plain text. Use `ChatReasoning` for thinking text and `ChatMessage` for replies.',
  status: 'stable',
  props: [
    { name: 'name', type: 'string', required: true, description: 'Name of the tool.' },
    { name: 'status', type: "'pending' | 'running' | 'done' | 'error'", default: "'pending'", description: 'State of the call. `running` shows a spinner and sets `aria-busy`. Unknown values read as `pending`.' },
    { name: 'open', type: 'boolean', description: 'Whether input and output are shown (`v-model:open`). Uncontrolled when omitted.' },
    { name: 'defaultOpen', type: 'boolean', default: 'false', description: 'Initial state when uncontrolled.' },
    { name: 'labels', type: 'Partial<ChatToolLabels>', description: 'Replaces built-in text: `pending`, `running`, `done`, `error`, `input`, `output` and `announcement` (`{name}: {status}`).' },
    { name: 'class', type: 'string | object | array', description: 'Merged last with tailwind-merge.' },
  ],
  slots: [
    { name: 'input', description: 'What the tool was called with.' },
    { name: 'output', description: 'What it returned, or the error it reported.' },
  ],
  emits: [{ name: 'update:open', payload: '[open: boolean]', description: 'The header was toggled.' }],
  examples: [
    {
      title: 'A finished call',
      description: 'Input and output open when the header is pressed.',
      code: `<ChatTool name="queue_depth" status="done" class="max-w-xl">
  <template #input><code class="font-mono">{ "queue": "kestrel-freight" }</code></template>
  <template #output><code class="font-mono">{ "depth": 0 }</code></template>
</ChatTool>`,
    },
    {
      title: 'Every status',
      description: 'The status is written out and has its own icon. A change is announced once.',
      code: `<div class="grid max-w-xl gap-2">
  <ChatTool name="read_report" status="pending" />
  <ChatTool name="search_docs" status="running" />
  <ChatTool name="create_ticket" status="done" />
  <ChatTool name="send_mail" status="error" />
</div>`,
    },
    {
      title: 'Controlled, with translated text',
      description: '`v-model:open` lets the app open a failed call. `labels` replaces the built-in words.',
      code: `<ChatTool v-model:open="open" name="send_mail" status="error" class="max-w-xl" :labels="{ error: 'Fehlgeschlagen', output: 'Ausgabe' }">
  <template #output>Sample error: the address was rejected.</template>
</ChatTool>`,
      script: `const open = ref(true)`,
      state: () => ({ open: ref(true) }),
    },
  ],
  a11y: [
    'The header is a button with `aria-expanded`; Enter and Space toggle it.',
    'Status is text plus an icon, never colour alone. The root sets `aria-busy` while running.',
    'One polite `role="status"` region announces "name: status" when the status changes. A call that mounts finished is silent, so loading an old thread announces nothing.',
  ],
  requires: ['Throws a ContractError when `name` is empty.'],
  llmNotes: [
    'Use one `ChatTool` per call and change `status` on the same instance, so the change is announced.',
    'Pass arguments and results through the `input` and `output` slots; wrap long JSON in `JsonViewer` or `CodeBlock`.',
  ],
  related: ['ChatReasoning', 'ChatMessage', 'ChatThread', 'CodeBlock'],
}
export default doc
