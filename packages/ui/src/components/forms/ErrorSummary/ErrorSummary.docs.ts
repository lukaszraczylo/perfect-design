import type { ComponentDoc } from '../../../docs-types'

const doc: ComponentDoc = {
  name: 'ErrorSummary',
  group: 'forms',
  subgroup: 'Form structure',
  summary: 'List every form error as a link that moves focus to its control.',
  description:
    'Use it at the top of a form with more than a few fields. Inside `Form` it needs no props. Elsewhere pass `errors`, keyed by control id. It renders nothing while there are no errors. It does not replace the error under each `Field`.',
  props: [
    { name: 'errors', type: 'Record<string, string | null | undefined>', description: 'Errors to list, keyed by control id (or by path with `idFor`). Empty messages are skipped. Defaults to the errors of the surrounding `Form`.' },
    { name: 'idFor', type: '(key: string) => string', description: 'Maps a key to the control id, for example `form.fieldId`.' },
    { name: 'title', type: 'string', default: "'Check these fields'", description: 'Heading text. It names the group.' },
    { name: 'level', type: '1 | 2 | 3 | 4 | 5 | 6', default: '2', description: 'Heading level. Other values fall back to 2.' },
    { name: 'labels', type: '{ title?: string }', description: 'Built-in strings. `ConfigProvider` sets `errorSummary.title`.' },
    { name: 'class', type: 'string', description: 'Extra classes, merged last.' },
  ],
  examples: [
    {
      title: 'Your own errors',
      description: 'Each key is the id of a control. Follow a link to move focus there.',
      code: `<div class="grid max-w-sm gap-4">
  <ErrorSummary :level="3" :errors="{ 'sample-name': 'Enter a display name' }" />
  <Field id="sample-name" label="Display name" error="Enter a display name"><Input /></Field>
</div>`,
    },
    {
      title: 'Custom title and composite control',
      description: 'A link to a group moves focus to the chosen option, or to the first one.',
      code: `<div class="grid max-w-sm gap-4">
  <ErrorSummary title="The sample order is incomplete" :level="3" :errors="{ 'sample-size': 'Choose a size' }" />
  <Field id="sample-size" label="Size" error="Choose a size">
    <RadioGroup>
      <RadioGroupItem value="s">Small</RadioGroupItem>
      <RadioGroupItem value="l">Large</RadioGroupItem>
    </RadioGroup>
  </Field>
</div>`,
    },
  ],
  a11y: [
    'A `role="group"` named by its heading, focusable by script (`tabindex="-1"`, or `focus()` on the component).',
    'Each error is a link with a 24px target. Enter or a click moves focus to the control, also for Select, RadioGroup and date picker triggers.',
    'It is not a live region, so errors are not announced twice. After a submit of your own, call `focus()` on it.',
  ],
  requires: ['Throws a ContractError when there is no `errors` prop and no surrounding `Form`.', 'Throws a ContractError when the title is empty.'],
  llmNotes: [
    'Inside `Form`, write `<ErrorSummary />` with no props.',
    'With `useForm` outside `Form`, pass `:errors="form.errors" :id-for="form.fieldId"`.',
    'Write messages that make sense without the field label next to them.',
  ],
  related: ['Form', 'Field'],
}

export default doc
