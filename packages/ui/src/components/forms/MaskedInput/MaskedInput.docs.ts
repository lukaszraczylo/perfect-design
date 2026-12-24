import { ref } from 'vue'
import type { ComponentDoc } from '../../../docs-types'

const doc: ComponentDoc = {
  name: 'MaskedInput',
  group: 'forms',
  subgroup: 'Text fields',
  summary: 'Text field with a pattern mask: the literals appear as the user types and the model holds the raw characters.',
  description:
    'Use `MaskedInput` for values with a fixed shape: a reference code, a card expiry, a postcode. The `mask` uses `#` for a digit, `A` for a letter and `*` for either; `\\` makes the next character a literal; every other character is shown as it is. **`v-model` is the raw value** (no literals); `update:masked` gives the shown one. Typing, pasting (with or without the literals), Backspace and Delete keep the caret in place. A half-filled value blocks a native submit; an empty one only when `required`. Do not mask values without one fixed shape, such as international phone numbers, names or email addresses. Use `PinInput` for one-time codes and `NumberInput` for numbers.',
  status: 'stable',
  props: [
    { name: 'mask', type: 'string', required: true, description: '`#` digit, `A` letter, `*` letter or digit, `\\` before a literal; other characters are literals.' },
    { name: 'modelValue', type: 'string | null', description: 'v-model: the raw characters. Characters that do not fit the mask are dropped.' },
    { name: 'defaultValue', type: 'string', description: 'Initial raw value when uncontrolled.' },
    { name: 'name', type: 'string', description: 'Form field name; a hidden input carries the value.' },
    { name: 'submit', type: "'raw' | 'masked'", default: "'raw'", description: 'What the form posts under `name`.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Disables the field.' },
    { name: 'readonly', type: 'boolean', default: 'false', description: 'Shows the value without editing.' },
    { name: 'required', type: 'boolean', default: 'false', description: 'An empty value blocks a native submit.' },
    { name: 'invalid', type: 'boolean', default: 'false', description: 'Sets aria-invalid and destructive styling.' },
    { name: 'variant', type: "'outline' | 'filled' | 'underline' | 'ghost'", default: "'outline'", description: 'Surface treatment, as on `Input`.' },
    { name: 'size', type: "'xs' | 'sm' | 'md' | 'lg'", default: "'md'", description: 'Height and text size, as on `Input`.' },
    { name: 'shape', type: "'rounded' | 'pill' | 'square'", default: "'rounded'", description: 'Corner shape.' },
    { name: 'status', type: "'default' | 'success' | 'warning' | 'error'", default: "'default'", description: 'Status colour plus an icon. `error` also sets `aria-invalid`.' },
    { name: 'statusLabel', type: 'string', description: 'Text of the hidden status message.' },
    { name: 'labels', type: 'Partial<{ incomplete }>', default: "'Enter the whole value'", description: 'Browser message for a half-filled value. A ConfigProvider can set `maskedInput.incomplete`.' },
    { name: 'class', type: 'string | object | array', description: 'Merged last on the input; wins over internal classes. Other attributes go to the input.' },
  ],
  emits: [
    { name: 'update:modelValue', payload: '[value: string]', description: 'The raw value after an edit.' },
    { name: 'update:masked', payload: '[value: string]', description: 'The shown value after an edit.' },
    { name: 'complete', payload: '[value: string]', description: 'Every slot is filled.' },
  ],
  examples: [
    {
      title: 'Card expiry',
      script: `const expiry = ref('')`,
      code: `<Field label="Expiry" hint="Month and year">
  <MaskedInput v-model="expiry" mask="##/##" name="expiry" placeholder="MM/YY" />
</Field>`,
      state: () => ({ expiry: ref('') }),
    },
    {
      title: 'Reference code with the shown value',
      script: `const code = ref('AB12')
const shown = ref('AB-12')`,
      code: `<div class="flex flex-col gap-2">
  <MaskedInput v-model="code" mask="AA-##" aria-label="Sample reference" @update:masked="shown = $event" />
  <p class="text-sm text-muted-foreground">Raw: {{ code || 'empty' }}. Shown: {{ shown || 'empty' }}.</p>
</div>`,
      state: () => ({ code: ref('AB12'), shown: ref('AB-12') }),
    },
  ],
  a11y: [
    'Give it a visible label with `Field`; a placeholder is not a name.',
    'State the expected format in the `Field` hint: screen reader users do not see the literals before they type.',
    'A digits-only mask opens the numeric keyboard.',
  ],
  related: ['Input', 'PinInput', 'NumberInput', 'Field'],
  requires: [
    'Throws a ContractError when the input has no accessible name: no `Field` label, wrapping or `for` label, `aria-label` or `aria-labelledby`.',
    'Throws a ContractError when `mask` has no slot (`#`, `A` or `*`).',
  ],
  llmNotes: [
    '`v-model` is the raw value without literals; store that.',
    'Put the format in the `Field` hint, and use `PinInput` for one-time codes.',
  ],
  replaces: ['hand-rolled input masking in app code'],
}
export default doc
