import { ref } from 'vue'
import type { ComponentDoc } from '../../../docs-types'

const doc: ComponentDoc = {
  name: 'ChatReasoning',
  group: 'data-display',
  subgroup: 'Chat',
  summary: 'Collapsible reasoning text with a streaming state and a duration in the header.',
  description:
    'Use `ChatReasoning` above a reply to hold the thinking that led to it. It is closed by default. While `streaming` the header reads "Thinking" with moving dots; afterwards it shows how long it took. Use `ChatTool` for tool calls and `ChatMessage` for the reply.',
  status: 'stable',
  props: [
    { name: 'text', type: 'string', description: 'Reasoning as plain text; line breaks are kept. The default slot replaces it.' },
    { name: 'streaming', type: 'boolean', default: 'false', description: 'The text is still arriving. Sets `aria-busy`.' },
    { name: 'duration', type: 'number', description: 'Seconds it took, rounded, at least 1. Invalid or negative values are ignored.' },
    { name: 'durationLabel', type: 'string', description: 'Header text for a finished block, instead of the duration sentence.' },
    { name: 'open', type: 'boolean', description: 'Whether the text is shown (`v-model:open`). Uncontrolled when omitted.' },
    { name: 'defaultOpen', type: 'boolean', default: 'false', description: 'Initial state when uncontrolled.' },
    { name: 'locale', type: 'string', description: 'BCP 47 locale for the duration. Falls back to `ConfigProvider`, then `en`.' },
    { name: 'labels', type: 'Partial<ChatReasoningLabels>', description: 'Replaces built-in text: `title`, `streaming`, `thoughtFor` and `thoughtForOne` (`{count}`).' },
    { name: 'class', type: 'string | object | array', description: 'Merged last with tailwind-merge.' },
  ],
  slots: [{ name: 'default', description: 'Content in place of `text`, for example `Markdown`.' }],
  emits: [{ name: 'update:open', payload: '[open: boolean]', description: 'The header was toggled.' }],
  examples: [
    {
      title: 'Finished',
      description: 'The header names the duration; press it to read the text.',
      code: `<ChatReasoning class="max-w-xl" :duration="12" text="Compare the depth of both queues, then check the last deploy." />`,
    },
    {
      title: 'Streaming',
      description: 'The state is written as "Thinking" and announced once.',
      code: `<ChatReasoning class="max-w-xl" streaming default-open text="Reading the first three rows" />`,
    },
    {
      title: 'Controlled, with Markdown and its own header text',
      description: '`v-model:open` controls the panel; `durationLabel` replaces the sentence.',
      code: `<ChatReasoning v-model:open="open" class="max-w-xl" duration-label="Checked two sources">
  <Markdown size="sm" source="1. Read the runbook\\n2. Compare it with the log" />
</ChatReasoning>`,
      script: `const open = ref(true)`,
      state: () => ({ open: ref(true) }),
    },
  ],
  a11y: [
    'The header is a button with `aria-expanded`; Enter and Space toggle it.',
    'Streaming is written in the header; the moving dots are decorative and stop under reduced motion.',
    'One polite `role="status"` region announces the start and the end of streaming, not the text as it grows.',
  ],
  llmNotes: [
    'Set `streaming` while reasoning text arrives, then pass `duration` in seconds.',
    'Keep it closed by default; bind `v-model:open` only when the app must open it.',
  ],
  related: ['ChatTool', 'ChatMessage', 'ChatThread'],
}
export default doc
