import { ref } from 'vue'
import type { ComponentDoc } from '../../../docs-types'

const columns = [
  { value: 'name', label: 'Name' },
  { value: 'owner', label: 'Owner' },
  { value: 'region', label: 'Region' },
  { value: 'size', label: 'Size' },
  { value: 'created', label: 'Created' },
  { value: 'id', label: 'Id (always shown)', disabled: true },
]
const columnsScript = `const columns = [
  { value: 'name', label: 'Name' },
  { value: 'owner', label: 'Owner' },
  { value: 'region', label: 'Region' },
  { value: 'size', label: 'Size' },
  { value: 'created', label: 'Created' },
  { value: 'id', label: 'Id (always shown)', disabled: true },
]`

const doc: ComponentDoc = {
  name: 'TransferList',
  group: 'forms',
  subgroup: 'Selection',
  summary: 'Two lists side by side: move items from Available to Chosen and back.',
  description:
    'Use `TransferList` when a user picks many items and needs to see the chosen set next to the rest: columns of a report, members of a group. The model is the array of chosen values, in the order they were added. For a few choices use checkboxes; where space is tight use `MultiSelect`. Lists are side by side from the `sm` breakpoint and stacked below it.',
  status: 'stable',
  props: [
    { name: 'options', type: 'TransferListOption[]', default: '[]', description: 'Every item as `{ value, label, disabled? }`. A `value` is a string or a number. A disabled item stays in its list.' },
    { name: 'modelValue', type: '(string | number)[]', description: 'v-model: the chosen values. Uncontrolled when omitted.' },
    { name: 'defaultValue', type: '(string | number)[]', default: '[]', description: 'Chosen values at the start when uncontrolled.' },
    { name: 'searchable', type: 'boolean', default: 'true', description: 'Search box above each list. Moves only take the rows the search shows.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks every move. Also inherited from a surrounding Field or Fieldset.' },
    { name: 'required', type: 'boolean', default: 'false', description: 'Blocks form submit while nothing is chosen. Also inherited from a surrounding Field.' },
    { name: 'invalid', type: 'boolean', default: 'false', description: 'Marks the Chosen list invalid. Also set by a Field with an error.' },
    { name: 'name', type: 'string', description: 'Form field name; one hidden input per chosen value.' },
    { name: 'labels', type: 'Partial<TransferListLabels>', description: 'Built-in text: `available`, `chosen`, `search` (`{list}`), `add`, `addAll`, `remove`, `removeAll`, `empty`, `noResults`, `required`, `added` and `removed` (plural). Wins over `ConfigProvider` labels (`transferList.<key>`).' },
    { name: 'class', type: 'string | object | array', description: 'Merged last on the root; wins over internal classes.' },
  ],
  slots: [{ name: 'option', props: '{ option: TransferListOption }', description: 'Content of a row (default: its label).' }],
  emits: [{ name: 'update:modelValue', payload: '[value: (string | number)[]]', description: 'Items moved, or a form reset restored the selection.' }],
  examples: [
    {
      title: 'Choose columns',
      script: `const shown = ref(['name'])\n${columnsScript}`,
      code: `<div class="grid max-w-2xl gap-2">
  <TransferList v-model="shown" :options="columns" aria-label="Report columns" />
  <p class="text-sm text-muted-foreground">Model: {{ shown.join(', ') || 'empty' }}</p>
</div>`,
      state: () => ({ shown: ref(['name']), columns }),
    },
    {
      title: 'Required in a form',
      description: 'Submit is blocked while nothing is chosen. Reset restores the starting selection.',
      script: columnsScript,
      code: `<form class="grid max-w-2xl gap-3" @submit.prevent>
  <Field label="Exported columns" required>
    <TransferList :options="columns" name="columns" :searchable="false" />
  </Field>
  <div class="flex gap-2">
    <Button type="submit">Export sample report</Button>
    <Button type="reset" variant="outline">Reset</Button>
  </div>
</form>`,
      state: () => ({ columns }),
    },
    {
      title: 'Own wording and row content',
      script: `const members = ref([1])\nconst users = [{ value: 1, label: 'Sample user A' }, { value: 2, label: 'Sample user B' }, { value: 3, label: 'Sample user C' }]`,
      code: `<TransferList v-model="members" class="max-w-2xl" :options="users" aria-label="Sample group members" :labels="{ available: 'Everyone', chosen: 'In the group' }">
  <template #option="{ option }"><span class="min-w-0 truncate">{{ option.label }}</span> <Badge variant="secondary">user</Badge></template>
</TransferList>`,
      state: () => ({
        members: ref([1]),
        users: [
          { value: 1, label: 'Sample user A' },
          { value: 2, label: 'Sample user B' },
          { value: 3, label: 'Sample user C' },
        ],
      }),
    },
    {
      title: 'Disabled',
      script: columnsScript,
      code: `<TransferList class="max-w-2xl" :options="columns" :default-value="['name', 'owner']" disabled aria-label="Locked columns" />`,
      state: () => ({ columns }),
    },
  ],
  a11y: [
    'The root is a `role="group"` named by the Field label, a Fieldset legend or `aria-label`. Each list is a multi-select `listbox` named by its heading.',
    'Keyboard: Tab reaches each search box, list and button. In a list, Arrow Up/Down, Home and End move, Space selects, Enter moves the selected rows (or the active one), Ctrl/Cmd+A selects all.',
    'A move is announced in a polite `role="status"` region. When the pressed button becomes disabled, focus goes to the list that received the items.',
    'Selected rows carry a check mark, not colour alone. Rows and buttons are at least 44px on touch devices.',
    'With `required`, the group description says "Required" and the Chosen list has `aria-required`.',
  ],
  related: ['MultiSelect', 'Checkbox', 'TreeSelect', 'Field'],
  requires: [
    'Throws a ContractError when the component has no accessible name: no `Field` label, `Fieldset` legend, `aria-label` or `aria-labelledby`.',
    'Throws a ContractError when an option `value` is missing, empty or used twice.',
  ],
  llmNotes: [
    'Name it with a `Field` label or `aria-label`; the list headings are not a name.',
    'Pass every item in `options`; `v-model` holds only the chosen values.',
    'Change the headings with `labels.available` and `labels.chosen`.',
  ],
  replaces: ['hand-rolled dual list boxes'],
}
export default doc
