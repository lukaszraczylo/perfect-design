import type { ComponentDoc } from '../../../docs-types'
import { ref } from 'vue'
import { useForm } from './useForm'

const required = (value: string, message: string) => (value.trim() ? '' : message)

const profile = () => {
  const saved = ref('')
  const form = useForm({
    initialValues: { name: '', email: '' },
    validate: (v) => ({ name: required(v.name, 'Enter a display name'), email: v.email.includes('@') ? '' : 'Enter an email address with an @' }),
    onSubmit: (v) => {
      saved.value = `Saved ${v.name}`
    },
  })
  return { form, saved }
}

const signup = () => {
  const form = useForm({
    initialValues: { handle: 'sample', plan: '', terms: false },
    validate: (v) => ({
      handle: required(v.handle, 'Enter a handle'),
      plan: v.plan ? '' : 'Choose a plan',
      terms: v.terms ? '' : 'Accept the sample terms',
    }),
  })
  const done = ref('')
  async function save() {
    await new Promise((resolve) => setTimeout(resolve, 600))
    // The server is the only one that knows a handle is taken.
    if (form.values.handle === 'sample') form.setErrors({ handle: 'This handle is taken. Choose another handle.' })
    else done.value = 'Workspace created'
  }
  return { form, save, done }
}

const doc: ComponentDoc = {
  name: 'Form',
  group: 'forms',
  subgroup: 'Form structure',
  summary: 'Submit a form from `useForm` with validation, busy state and focus on the first problem.',
  description: [
    'Use `useForm` with `Form` when a form validates values or waits for a server. Keep a plain `<form>` for a form with one control and no validation.',
    '`useForm({ initialValues, validate, onSubmit })` returns reactive `values`, `errors`, `touched`, `dirty`, `submitting` and `submitCount`, the bindings `field(path)` and `control(path)`, and `fieldId`, `setErrors`, `reset` and `submit`. Do not destructure `submitting` or `dirty`: they stop updating.',
    'Nothing is validated before the first submit. After it, every change of a value validates again. An older async result never replaces a newer one. A `setErrors` message stays until its value changes or the next submit. `errors` follow the order in which `validate` returns them.',
    'Paths are dot paths (`address.city`, `items.0.name`). A key that contains a dot cannot be addressed. `validate` gets and `onSubmit` receives a copy: arrays, plain objects, dates, sets and maps are copied, files and class instances are shared, so `reset` cannot undo a change inside them. A submit that is still validating goes on when the component unmounts. A schema library plugs in through `validate`.',
  ].join('\n\n'),
  props: [
    { name: 'form', type: 'UseFormReturn<T>', required: true, description: 'The result of `useForm`.' },
    { name: 'onSubmit', type: '(values: T) => unknown', description: 'The `@submit` listener. It runs after validation with a copy of the values, is awaited, and replaces the `onSubmit` option.' },
    { name: 'class', type: 'string', description: 'Extra classes on the `<form>`, merged last.' },
  ],
  slots: [{ name: 'default', description: 'Fields, sections and actions.', props: '{ form: UseFormReturn<T>, submitting: boolean }' }],
  emits: [{ name: 'reset', payload: '[event: Event]', description: 'A native reset. Call `preventDefault` to keep the values.' }],
  examples: [
    {
      title: 'Validate and save',
      description: 'Submit the empty form to see the summary and the field errors.',
      code: `<Form :form="form" class="max-w-sm">
  <ErrorSummary :level="3" />
  <Field label="Display name" required v-bind="form.field('name')">
    <Input v-bind="form.control('name')" autocomplete="off" />
  </Field>
  <Field label="Email" required v-bind="form.field('email')">
    <Input v-bind="form.control('email')" type="email" autocomplete="off" />
  </Field>
  <FormActions>
    <Button type="reset" variant="outline">Undo changes</Button>
    <Button type="submit">Save profile</Button>
  </FormActions>
  <p role="status" class="text-sm text-muted-foreground">{{ saved }}</p>
</Form>`,
      script: `const saved = ref('')
const form = useForm({
  initialValues: { name: '', email: '' },
  validate: (v) => ({
    name: v.name.trim() ? '' : 'Enter a display name',
    email: v.email.includes('@') ? '' : 'Enter an email address with an @',
  }),
  onSubmit: (v) => {
    saved.value = \`Saved \${v.name}\`
  },
})`,
      state: profile,
    },
    {
      title: 'Server error',
      description: 'The sample server rejects the handle "sample". Editing the field clears that error.',
      code: `<Form :form="form" @submit="save" v-slot="{ submitting }" class="max-w-sm">
  <ErrorSummary title="The workspace was not created" :level="3" />
  <Field label="Workspace handle" required v-bind="form.field('handle')">
    <Input v-bind="form.control('handle')" autocomplete="off" />
  </Field>
  <Field label="Plan" required v-bind="form.field('plan')">
    <Select v-bind="form.control('plan')">
      <SelectTrigger><SelectValue placeholder="Choose a plan" /></SelectTrigger>
      <SelectContent>
        <SelectItem value="a">Sample plan A</SelectItem>
        <SelectItem value="b">Sample plan B</SelectItem>
      </SelectContent>
    </Select>
  </Field>
  <Field v-bind="form.field('terms')">
    <Checkbox v-bind="form.control('terms')" label="I accept the sample terms" />
  </Field>
  <FormActions>
    <Button type="submit" :loading="submitting" focusable-while-loading>Create workspace</Button>
  </FormActions>
  <p role="status" class="text-sm text-muted-foreground">{{ done }}</p>
</Form>`,
      script: `const form = useForm({
  initialValues: { handle: 'sample', plan: '', terms: false },
  validate: (v) => ({
    handle: v.handle.trim() ? '' : 'Enter a handle',
    plan: v.plan ? '' : 'Choose a plan',
    terms: v.terms ? '' : 'Accept the sample terms',
  }),
})
const done = ref('')
const createWorkspace = async (values: { handle: string }) => {
  await new Promise((resolve) => setTimeout(resolve, 600))
  return { handleTaken: values.handle === 'sample' }
}
async function save() {
  const reply = await createWorkspace(form.values)
  if (reply.handleTaken) form.setErrors({ handle: 'This handle is taken. Choose another handle.' })
  else done.value = 'Workspace created'
}`,
      state: signup,
    },
    {
      title: 'With sections',
      code: `<Form :form="form">
  <FormSection title="Profile" :columns="2">
    <Field label="Display name" v-bind="form.field('name')"><Input v-bind="form.control('name')" /></Field>
    <Field label="Email" v-bind="form.field('email')"><Input v-bind="form.control('email')" type="email" /></Field>
  </FormSection>
  <FormActions submit-label="Save profile" />
</Form>`,
      script: `const saved = ref('')
const form = useForm({
  initialValues: { name: '', email: '' },
  validate: (v) => ({ name: v.name.trim() ? '' : 'Enter a display name', email: v.email.includes('@') ? '' : 'Enter an email address with an @' }),
  onSubmit: (v) => {
    saved.value = \`Saved \${v.name}\`
  },
})`,
      state: profile,
    },
  ],
  a11y: [
    'A native `<form novalidate>`: Enter submits, and a reset button resets the form.',
    'A failed submit moves focus to the `ErrorSummary` in the form, else to the first invalid control.',
    'While a submit runs the form has `aria-busy`. The `submit-label` button of `FormActions` keeps focus. Give your own submit button `:loading` and `focusable-while-loading`: without the second one the browser drops its focus.',
    'Field errors are announced by `Field`. Announce success in your own `role="status"` region.',
  ],
  requires: ['Throws a ContractError when the `form` prop is missing.', 'Throws a ContractError when there is no submit handler: no `@submit` listener and no `onSubmit` option of `useForm`.'],
  llmNotes: [
    'Call `useForm` in setup, then bind `<Form :form="form">`. Bind each field twice: `v-bind="form.field(path)"` on `Field` and `v-bind="form.control(path)"` on its control.',
    'Write `@submit="save"` without `.prevent`: the listener gets the values, not an event.',
    'Put `<ErrorSummary />` first in the form. Write error messages that name the field.',
    'Report server errors with `form.setErrors`. Do not keep a second error state.',
    'Do not add the `required` attribute as the only check: the form is `novalidate`, so `validate` must check it.',
  ],
  related: ['ErrorSummary', 'Field', 'FormSection', 'FormActions'],
  replaces: ['hand-rolled submit, loading and error state around a `<form>`'],
}

export default doc
