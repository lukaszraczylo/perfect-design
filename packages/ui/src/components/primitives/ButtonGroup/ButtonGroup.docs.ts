import { faChevronDown } from '@fortawesome/free-solid-svg-icons'
import type { ComponentDoc } from '../../../docs-types'

const doc: ComponentDoc = {
  name: 'ButtonGroup',
  group: 'primitives',
  subgroup: 'Buttons',
  summary: 'Joins related action buttons into one control, including a split button.',
  description:
    'Use `ButtonGroup` for actions that belong together: previous and next, or a primary action with a menu of its variants (split button). Put `Button` elements (or a `DropdownMenuTrigger as-child` around one) directly inside; the group squares the inner corners and shares one border between neighbours. It holds no state. For a pressed or selected state use `ToggleGroup`.',
  status: 'stable',
  props: [
    { name: 'orientation', type: "'horizontal' | 'vertical'", default: "'horizontal'", description: 'Row or column. Unknown values fall back to horizontal.' },
    { name: 'as', type: 'string | Component', default: "'div'", description: 'Element to render.' },
    { name: 'asChild', type: 'boolean', default: 'false', description: 'Render the single slot child instead of a wrapper.' },
    { name: 'class', type: 'string | object | array', description: 'Merged last; wins over internal classes.' },
  ],
  slots: [{ name: 'default', description: 'The buttons, as direct children.' }],
  examples: [
    {
      title: 'Joined actions',
      code: `<ButtonGroup aria-label="Page navigation">
  <Button variant="outline">Previous</Button>
  <Button variant="outline">Next</Button>
</ButtonGroup>`,
    },
    {
      title: 'Split button',
      script: "import { faChevronDown } from '@fortawesome/free-solid-svg-icons'",
      description: 'The main action beside a menu with its variants.',
      code: `<ButtonGroup aria-label="Save options">
  <Button>Save changes</Button>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button size="icon" aria-label="More save options"><Icon :icon="faChevronDown" /></Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <DropdownMenuItem>Save as draft</DropdownMenuItem>
      <DropdownMenuItem>Save a copy</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</ButtonGroup>`,
      state: () => ({ faChevronDown }),
    },
    {
      title: 'Vertical',
      code: `<ButtonGroup orientation="vertical" aria-label="Sample zoom">
  <Button variant="outline">Zoom in</Button>
  <Button variant="outline">Zoom out</Button>
</ButtonGroup>`,
    },
  ],
  a11y: [
    'The root has role="group"; name it with aria-label or aria-labelledby.',
    'Each button stays a separate Tab stop. There is no arrow-key roving.',
    'A split button menu trigger is icon only, so it needs its own aria-label.',
    'The focused button is raised above its neighbours so the focus ring is not covered.',
  ],
  requires: ['Throws a ContractError when a ButtonGroup has neither `aria-label` nor `aria-labelledby`.'],
  related: ['Button', 'ToggleGroup', 'DropdownMenu'],
  llmNotes: [
    'Use ButtonGroup for actions; use ToggleGroup when a button shows a pressed state.',
    'Keep the buttons as direct children and give them the same variant and size.',
  ],
  replaces: ['hand-rolled joined or split button markup'],
}
export default doc
