import { ref } from 'vue'
import type { ComponentDoc } from '../../../docs-types'
import type { TreeItem } from '../../data-display/Tree/flatten'

const folders: TreeItem[] = [
  {
    id: 'docs',
    label: 'Documents',
    children: [
      { id: 'reports', label: 'Reports', children: [{ id: 'q1', label: 'Quarter one' }, { id: 'q2', label: 'Quarter two' }] },
      { id: 'notes', label: 'Notes' },
      { id: 'archive', label: 'Archive', disabled: true },
    ],
  },
  { id: 'media', label: 'Media', children: [{ id: 'photos', label: 'Photos' }, { id: 'video', label: 'Video' }] },
]

const foldersScript = `const folders = [
  { id: 'docs', label: 'Documents', children: [
    { id: 'reports', label: 'Reports', children: [{ id: 'q1', label: 'Quarter one' }, { id: 'q2', label: 'Quarter two' }] },
    { id: 'notes', label: 'Notes' },
    { id: 'archive', label: 'Archive', disabled: true },
  ] },
  { id: 'media', label: 'Media', children: [{ id: 'photos', label: 'Photos' }, { id: 'video', label: 'Video' }] },
]`

const doc: ComponentDoc = {
  name: 'TreeSelect',
  group: 'forms',
  subgroup: 'Choice',
  summary: 'Pick one or several nodes of a hierarchy (folders, categories, org units) from a popover tree with search.',
  description:
    'Use `TreeSelect` when the choices form a hierarchy. It takes the same `items` as `Tree` (`{ id, label, children?, icon?, disabled?, hasChildren?, loading? }`). Use `Select` or `Combobox` for a flat list, `MultiSelect` for flat multiple choice, and `Tree` when the hierarchy is page content and not a form value.\n\nThe model is a node id (`string | null`), or `string[]` with `multiple`. Without `cascade` every node is independent: the model holds exactly the ids the user checked.\n\nWith `multiple` and `cascade` the model holds the ids of the checked **leaf** nodes only. A branch is never added: its checked or indeterminate state is derived from its leaves, as in `Tree`. A branch id that you put in the model counts as all its enabled leaves; the component shows and submits the leaf ids, and writes them to the model on the next change by the user. A branch whose children are not loaded yet is a leaf until they arrive.\n\nA value that is not in `items` stays in the model and shows as its id.',
  status: 'stable',
  props: [
    { name: 'items', type: 'TreeItem[]', default: '[]', description: 'The hierarchy, the same nodes as `Tree`. Ids must be unique.' },
    { name: 'modelValue', type: 'string | string[] | null', description: 'Selected id, or ids with `multiple` (v-model). Omit for uncontrolled use; `null` means nothing selected.' },
    { name: 'defaultValue', type: 'string | string[]', description: 'Initial selection when uncontrolled.' },
    { name: 'multiple', type: 'boolean', default: 'false', description: 'Pick several nodes with checkboxes. The popup stays open.' },
    { name: 'cascade', type: 'boolean', default: 'false', description: 'With `multiple`: a branch checks all its enabled leaves and shows indeterminate when only some are checked. The model holds leaf ids.' },
    { name: 'leafOnly', type: 'boolean', default: 'false', description: 'Only nodes without children can be in the model. A branch then only opens and closes (with `cascade` its checkbox still checks its leaves).' },
    { name: 'expanded', type: 'string[]', description: 'Expanded branch ids (v-model:expanded).' },
    { name: 'defaultExpanded', type: 'string[]', description: 'Branches open at the start when uncontrolled. Opening the popup also expands the path to the first selected node.' },
    { name: 'open', type: 'boolean', description: 'Open state (v-model:open). Never open while disabled or readonly.' },
    { name: 'searchable', type: 'boolean', default: 'true', description: 'Show the search box. Matches keep their ancestors visible. It searches the loaded nodes only.' },
    { name: 'placeholder', type: 'string', default: "'Select...'", description: 'Trigger text when nothing is selected.' },
    { name: 'searchPlaceholder', type: 'string', default: "'Search...'", description: 'Placeholder and accessible name of the search box.' },
    { name: 'emptyText', type: 'string', default: "'No results found'", description: 'Shown when nothing matches or there are no items.' },
    { name: 'clearable', type: 'boolean', default: 'false', description: 'Show a clear button while something is selected. Selected disabled nodes stay.' },
    { name: 'maxVisible', type: 'number', default: '3', description: 'Chips in the trigger (`multiple`) before "+N more".' },
    { name: 'size', type: "'xs' | 'sm' | 'md' | 'lg'", default: "'md'", description: 'Trigger min height. At least 44px tall on touch devices.' },
    { name: 'variant', type: "'outline' | 'filled' | 'underline' | 'ghost'", default: "'outline'", description: 'Surface of the trigger.' },
    { name: 'shape', type: "'rounded' | 'pill' | 'square'", default: "'rounded'", description: 'Corners of the trigger.' },
    { name: 'status', type: "'default' | 'success' | 'warning' | 'error'", default: "'default'", description: 'Validation status with an icon as well as colour. `error` also sets `aria-invalid`.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Disables the control. Also inherited from a Field or Fieldset.' },
    { name: 'readonly', type: 'boolean', default: 'false', description: 'The value is shown and submitted but the popup does not open.' },
    { name: 'required', type: 'boolean', default: 'false', description: 'Blocks native submit while empty. Also inherited from a Field.' },
    { name: 'invalid', type: 'boolean', default: 'false', description: 'Sets `aria-invalid` and the destructive border.' },
    { name: 'name', type: 'string', description: 'Form field name; one hidden input per selected id. A form reset restores the loaded value.' },
    { name: 'id', type: 'string', description: 'Trigger id. Falls back to the Field id, then a generated one.' },
    { name: 'labels', type: 'Partial<TreeSelectLabels>', description: 'Built-in text: `placeholder`, `search`, `empty`, `clearSelection`, `more` (`{count}`), `options`, `loading`, `required` and `results` (plural, `{count}`). Wins over `ConfigProvider` labels (`treeSelect.<key>`).' },
    { name: 'ignoreFilter', type: 'boolean', default: 'false', description: 'Server search: show `items` as given, without the built-in filter. Selected ids keep the label they last had. With `cascade`, a branch id in the model stands for the leaves it had in the last `items` shown without a search.' },
    { name: 'virtual', type: 'boolean', default: 'false', description: 'Render only the rows near the scroll position. Use it for hundreds of open rows.' },
    { name: 'rowHeight', type: 'number', default: '32', description: 'Row height in pixels for `virtual`. A taller rendered row (touch devices) wins.' },
    { name: 'class', type: 'string | object | array', description: 'Merged last on the root (`data-slot="tree-select"`). Other attributes go to the trigger.' },
  ],
  slots: [
    { name: 'item', props: '{ item: TreeItem; level: number; expanded: boolean; selected: boolean; state: TreeCheckState }', description: 'Content of a row, after the chevron and checkbox.' },
    { name: 'empty', description: 'Content of the empty state.' },
  ],
  emits: [
    { name: 'update:modelValue', payload: '[value: string | string[] | null]', description: 'The user changed the selection, or a form reset restored it.' },
    { name: 'update:open', payload: '[open: boolean]', description: 'The popup opens or closes.' },
    { name: 'update:expanded', payload: '[ids: string[]]', description: 'A branch opens or closes outside a search.' },
    { name: 'update:searchTerm', payload: '[term: string]', description: 'The search box text. `""` when the popup closes.' },
    { name: 'load-children', payload: '[item: TreeItem]', description: 'An open node has `hasChildren` and no `children`: fetch them and set them on the item. Once per opening.' },
  ],
  examples: [
    {
      title: 'One folder',
      script: `const folder = ref(null)\n${foldersScript}`,
      code: `<div class="grid max-w-sm gap-2">
  <TreeSelect v-model="folder" :items="folders" aria-label="Destination folder" clearable />
  <p class="text-sm text-muted-foreground">Model: {{ folder ?? 'null' }}</p>
</div>`,
      state: () => ({ folder: ref(null), folders }),
    },
    {
      title: 'Several nodes, independent',
      description: 'Checking a folder says nothing about its contents.',
      script: `const picked = ref(['reports'])\n${foldersScript}`,
      code: `<div class="grid max-w-sm gap-2">
  <TreeSelect v-model="picked" :items="folders" multiple aria-label="Watched folders" />
  <p class="text-sm text-muted-foreground">Model: {{ picked.join(', ') || 'empty' }}</p>
</div>`,
      state: () => ({ picked: ref(['reports']), folders }),
    },
    {
      title: 'Cascade: the model holds the leaves',
      description: 'Checking a folder checks everything inside it. A partly checked folder is indeterminate.',
      script: `const files = ref(['q1'])\n${foldersScript}`,
      code: `<div class="grid max-w-sm gap-2">
  <TreeSelect v-model="files" :items="folders" multiple cascade :max-visible="2" aria-label="Files to export" />
  <p class="text-sm text-muted-foreground">Model: {{ files.join(', ') || 'empty' }}</p>
</div>`,
      state: () => ({ files: ref(['q1']), folders }),
    },
    {
      title: 'Leaves only, without search',
      script: foldersScript,
      code: `<div class="max-w-sm">
  <TreeSelect :items="folders" leaf-only :searchable="false" :default-expanded="['media']" placeholder="Choose a file" aria-label="Cover file" />
</div>`,
      state: () => ({ folders }),
    },
    {
      title: 'Load children when a node opens',
      description: 'Set `loading` while you fetch, then set `children` on the same node. The sample data arrives after a short wait.',
      script: `const nodes = ref<TreeItem[]>([{ id: 'region', label: 'Sample region', hasChildren: true }])
function load(item: TreeItem) {
  nodes.value = [{ ...item, loading: true }]
  setTimeout(() => (nodes.value = [{ ...item, loading: false, children: [{ id: 'site-a', label: 'Sample site A' }, { id: 'site-b', label: 'Sample site B' }] }]), 600)
}`,
      code: `<div class="max-w-sm">
  <TreeSelect :items="nodes" aria-label="Site" @load-children="load" />
</div>`,
      state: () => {
        const nodes = ref<TreeItem[]>([{ id: 'region', label: 'Sample region', hasChildren: true }])
        const load = (item: TreeItem) => {
          nodes.value = [{ ...item, loading: true }]
          setTimeout(() => (nodes.value = [{ ...item, loading: false, children: [{ id: 'site-a', label: 'Sample site A' }, { id: 'site-b', label: 'Sample site B' }] }]), 600)
        }
        return { nodes, load }
      },
    },
    {
      title: 'Inside a dialog',
      description: 'The tree opens above the dialog. Escape closes the tree first, then the dialog.',
      script: foldersScript,
      code: `<Dialog>
  <DialogTrigger as-child><Button variant="outline">Move a sample file</Button></DialogTrigger>
  <DialogContent>
    <DialogTitle>Move a sample file</DialogTitle>
    <DialogDescription>Choose the folder that receives the file.</DialogDescription>
    <Field label="Folder"><TreeSelect :items="folders" /></Field>
  </DialogContent>
</Dialog>`,
      state: () => ({ folders }),
    },
    {
      title: 'Sizes',
      script: foldersScript,
      code: `<div class="grid max-w-sm gap-3">
  <TreeSelect :items="folders" size="xs" placeholder="Extra small" aria-label="Extra small" />
  <TreeSelect :items="folders" size="sm" placeholder="Small" aria-label="Small" />
  <TreeSelect :items="folders" size="md" placeholder="Medium" aria-label="Medium" />
  <TreeSelect :items="folders" size="lg" placeholder="Large" aria-label="Large" />
</div>`,
      state: () => ({ folders }),
    },
    {
      title: 'Variants and shapes',
      script: foldersScript,
      code: `<div class="grid max-w-sm gap-3">
  <TreeSelect :items="folders" placeholder="Outline" aria-label="Outline" />
  <TreeSelect :items="folders" variant="filled" placeholder="Filled" aria-label="Filled" />
  <TreeSelect :items="folders" variant="underline" placeholder="Underline" aria-label="Underline" />
  <TreeSelect :items="folders" variant="ghost" placeholder="Ghost" aria-label="Ghost" />
  <TreeSelect :items="folders" shape="pill" placeholder="Pill" aria-label="Pill" />
  <TreeSelect :items="folders" shape="square" placeholder="Square" aria-label="Square" />
</div>`,
      state: () => ({ folders }),
    },
    {
      title: 'Status, readonly and disabled',
      script: foldersScript,
      code: `<div class="grid max-w-sm gap-4">
  <Field label="Source folder" hint="Sample message: this folder is writable."><TreeSelect :items="folders" status="success" default-value="notes" /></Field>
  <Field label="Shared folder" hint="Sample message: other people can see this folder."><TreeSelect :items="folders" status="warning" default-value="photos" /></Field>
  <Field label="Target folder" error="Sample message: choose a folder."><TreeSelect :items="folders" status="error" /></Field>
  <TreeSelect :items="folders" readonly default-value="video" aria-label="Read only" />
  <TreeSelect :items="folders" disabled default-value="video" aria-label="Disabled" />
</div>`,
      state: () => ({ folders }),
    },
    {
      title: 'Required in a form',
      description: 'Submit is blocked while nothing is selected. Reset restores the starting value.',
      script: foldersScript,
      code: `<form class="grid max-w-sm gap-3" @submit.prevent>
  <Field label="Category" required>
    <TreeSelect :items="folders" name="category" />
  </Field>
  <div class="flex gap-2">
    <Button type="submit">Save category</Button>
    <Button type="reset" variant="outline">Reset</Button>
  </div>
</form>`,
      state: () => ({ folders }),
    },
    {
      title: 'Server search',
      description: 'With `ignore-filter` the tree shows what the server returned, opened. The sample records are filtered in the script.',
      script: `const all = [{ id: 'north', label: 'Sample region north', children: [{ id: 'n1', label: 'Sample site A, code ACC-1' }] }, { id: 'south', label: 'Sample region south', children: [{ id: 's1', label: 'Sample site B, code ACC-2' }] }]
const found = ref(all)
const search = (term: string) => (found.value = all.filter((region) => region.children[0].label.toLowerCase().includes(term.toLowerCase())))`,
      code: `<div class="max-w-sm">
  <TreeSelect :items="found" ignore-filter aria-label="Sample site" @update:search-term="search" />
</div>`,
      state: () => {
        const all = [
          { id: 'north', label: 'Sample region north', children: [{ id: 'n1', label: 'Sample site A, code ACC-1' }] },
          { id: 'south', label: 'Sample region south', children: [{ id: 's1', label: 'Sample site B, code ACC-2' }] },
        ]
        const found = ref(all)
        const search = (term: string) => (found.value = all.filter((region) => region.children[0]!.label.toLowerCase().includes(term.toLowerCase())))
        return { found, search }
      },
    },
    {
      title: 'Long tree with windowing',
      description: '`virtual` renders only the rows near the scroll position. Keyboard movement and search cover all rows.',
      script: `const many = Array.from({ length: 2000 }, (_, i) => ({ id: 'item-' + (i + 1), label: 'Sample item ' + (i + 1) }))`,
      code: `<div class="max-w-sm">
  <TreeSelect :items="many" virtual :row-height="32" aria-label="Sample item" />
</div>`,
      state: () => ({ many: Array.from({ length: 2000 }, (_, i) => ({ id: 'item-' + (i + 1), label: 'Sample item ' + (i + 1) })) }),
    },
  ],
  a11y: [
    'The trigger is a button with `aria-haspopup="dialog"` and `aria-expanded`. Its name is the Field label or `aria-label`, combined with the visible value.',
    'The popup is a dialog with a search box and a `tree` of `treeitem`s with `aria-level`, `aria-posinset`, `aria-setsize` and `aria-expanded`. Single mode uses `aria-selected`; multiple mode sets `aria-multiselectable` and uses `aria-checked`, `mixed` for a partly checked branch.',
    'Trigger: Enter, Space, ArrowDown and ArrowUp open. Typing opens with that search.',
    'Search box: ArrowDown or Enter moves into the tree, ArrowUp to the last node.',
    'Tree: ArrowUp and ArrowDown move, ArrowRight opens or enters, ArrowLeft closes or goes to the parent (swapped in right-to-left), Home and End jump, typing jumps to a label. Enter and Space pick or toggle.',
    'Escape closes and returns focus to the trigger. Inside a Dialog only the popup closes. Tab past the last control closes and moves on.',
    'One polite status region announces loading, the number of matches and the empty text. Rows are at least 24px, 44px on touch devices.',
  ],
  requires: [
    'Throws a ContractError when the trigger has no accessible name (Field label, wrapping label, `aria-label` or `aria-labelledby`).',
    'Throws a ContractError when a node has no non-empty string `id`.',
    'Throws a ContractError when two nodes share an `id`.',
  ],
  related: ['Tree', 'Combobox', 'MultiSelect', 'Select'],
  llmNotes: [
    'For server search set `ignore-filter` and replace `items` on `update:searchTerm`.',
    'For long trees set `virtual`; set `row-height` when the `item` slot draws taller rows, and keep rows one height.',
    'Name it with a `Field` label or `aria-label`.',
    'Use it only for hierarchies. Flat lists use `Select`, `Combobox` or `MultiSelect`.',
    'Add `cascade` only when checking a parent must mean all of its children; the model then holds leaf ids.',
    'For lazy branches set `hasChildren` without `children`, handle `load-children`, and set `loading` while fetching.',
  ],
  replaces: ['hand-rolled Popover with a checkbox tree inside'],
}

export default doc
