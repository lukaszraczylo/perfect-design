import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, h, nextTick, onErrorCaptured } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { configureStrictMode } from '../../../lib/contract'
import { Button } from '../../primitives/Button'
import { ErrorSummary } from '../ErrorSummary'
import { Field } from '../Field'
import { FormActions } from '../FormActions'
import { Input } from '../Input'
import { RadioGroup, RadioGroupItem } from '../RadioGroup'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../Select'
import Form from './Form.vue'
import { useForm, type UseFormOptions } from './useForm'

const components = { Form, ErrorSummary, Field, Input, Button, RadioGroup, RadioGroupItem, Select, SelectTrigger, SelectValue, SelectContent, SelectItem }
const wrappers: VueWrapper[] = []
const settle = async () => {
  await flushPromises()
  await new Promise((r) => setTimeout(r))
  await flushPromises()
}
type Values = { email: string; plan: string; size: string }
const validate = (v: Values) => ({
  email: v.email ? '' : 'Enter an email',
  plan: v.plan ? '' : 'Choose a plan',
  size: v.size ? '' : 'Choose a size',
})

const fields = `
  <Field label="Email" v-bind="form.field('email')"><Input v-bind="form.control('email')" /></Field>
  <Field label="Plan" v-bind="form.field('plan')">
    <Select v-bind="form.control('plan')">
      <SelectTrigger><SelectValue placeholder="Pick" /></SelectTrigger>
      <SelectContent><SelectItem value="a">Sample plan A</SelectItem></SelectContent>
    </Select>
  </Field>
  <Field label="Size" v-bind="form.field('size')">
    <RadioGroup v-bind="form.control('size')"><RadioGroupItem value="s">Small</RadioGroupItem><RadioGroupItem value="l">Large</RadioGroupItem></RadioGroup>
  </Field>
  <Button type="submit">Save</Button><Button type="reset">Undo</Button>`

function render(options: Partial<UseFormOptions<Values>> = {}, template = `<Form :form="form"><ErrorSummary />${fields}</Form>`, extra: Record<string, unknown> = {}) {
  let form!: ReturnType<typeof useForm<Values>>
  const wrapper = mount(
    defineComponent({
      components,
      setup() {
        form = useForm<Values>({ initialValues: { email: '', plan: '', size: '' }, validate, onSubmit: () => {}, ...options })
        return { form, ...extra }
      },
      template,
    }),
    { attachTo: document.body },
  )
  wrappers.push(wrapper)
  return { wrapper, form }
}
const submit = async (wrapper: VueWrapper) => {
  await wrapper.find('form').trigger('submit')
  await settle()
}

afterEach(() => {
  wrappers.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
  configureStrictMode('off')
})

describe('Form', () => {
  it('renders a novalidate post form and lets class and attributes through', () => {
    const { wrapper } = render({}, '<Form :form="form" class="gap-8" aria-label="Sample" method="get">x</Form>')
    const form = wrapper.find('form')
    expect(form.attributes()).toMatchObject({ 'data-slot': 'form', novalidate: '', method: 'get', 'aria-label': 'Sample' })
    expect(form.classes()).toContain('gap-8')
    expect(form.classes()).not.toContain('gap-4')
    expect(form.attributes('aria-busy')).toBeUndefined()
  })

  it('focuses the summary on a failed submit and lists linked errors', async () => {
    const onSubmit = vi.fn()
    const { wrapper, form } = render({ onSubmit })
    expect(wrapper.find('[data-slot="error-summary"]').exists()).toBe(false)
    await submit(wrapper)
    const summary = wrapper.find('[data-slot="error-summary"]')
    expect(document.activeElement).toBe(summary.element)
    expect(wrapper.findAll('a').map((a) => a.attributes('href'))).toEqual(['email', 'plan', 'size'].map((p) => `#${form.fieldId(p)}`))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('moves focus to text, select and radio controls from the links', async () => {
    const { wrapper } = render()
    await submit(wrapper)
    const [email, plan, size] = wrapper.findAll('[data-slot="error-summary-link"]')
    await email!.trigger('click')
    expect(document.activeElement).toBe(wrapper.find('input').element)
    await plan!.trigger('click')
    expect(document.activeElement).toBe(wrapper.find('[role="combobox"]').element)
    await size!.trigger('click')
    expect(document.activeElement?.getAttribute('role')).toBe('radio')
  })

  it('focuses the first invalid control without a summary', async () => {
    const { wrapper } = render({ validate: () => ({ size: 'Choose a size', plan: 'Choose a plan' }) }, `<Form :form="form">${fields}</Form>`)
    await submit(wrapper)
    expect(document.activeElement).toBe(wrapper.find('[role="combobox"]').element)
  })

  it('runs the @submit listener, awaited, and sets the busy state', async () => {
    let done!: () => void
    const onSubmit = vi.fn()
    const save = vi.fn(() => new Promise<void>((r) => (done = r)))
    const { wrapper, form } = render({ onSubmit, validate: undefined }, '<Form :form="form" @submit="save" v-slot="{ submitting }">{{ submitting }}</Form>', { save })
    await submit(wrapper)
    await submit(wrapper)
    expect(save).toHaveBeenCalledTimes(1)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(wrapper.find('form').attributes('aria-busy')).toBe('true')
    expect(wrapper.text()).toBe('true')
    done()
    await settle()
    expect(form.submitting).toBe(false)
    expect(wrapper.find('form').attributes('aria-busy')).toBeUndefined()
  })

  it('focuses the summary for server errors and reports a rejection to the app', async () => {
    const errorHandler = vi.fn()
    let form!: ReturnType<typeof useForm<{ a: string }>>
    const wrapper = mount(
      defineComponent({
        components,
        setup() {
          form = useForm({
            initialValues: { a: '' },
            onSubmit: async () => {
              form.setErrors({ a: 'Already taken' })
              throw new Error('conflict')
            },
          })
          return { form }
        },
        template: '<Form :form="form"><ErrorSummary /></Form>',
      }),
      { attachTo: document.body, global: { config: { errorHandler } } },
    )
    wrappers.push(wrapper)
    await submit(wrapper)
    expect(errorHandler.mock.calls[0]![0].message).toBe('conflict')
    expect(document.activeElement?.getAttribute('data-slot')).toBe('error-summary')
    expect(form.submitting).toBe(false)
  })

  it('native reset restores edited, loaded and pristine values', async () => {
    const { wrapper, form } = render()
    const input = wrapper.find('input')
    await input.setValue('typed')
    await submit(wrapper)
    ;(wrapper.find('form').element as HTMLFormElement).reset()
    await settle()
    await settle()
    expect(form.values.email).toBe('')
    expect((input.element as HTMLInputElement).value).toBe('')
    expect(form.errors).toEqual({})
    // The app loads a value, the user clears it back to the initial one, then resets.
    form.values.email = 'loaded'
    await settle()
    await input.setValue('')
    ;(wrapper.find('form').element as HTMLFormElement).reset()
    await settle()
    await settle()
    expect(form.values.email).toBe('')
    expect((input.element as HTMLInputElement).value).toBe('')
  })

  it('keeps what the app sets right after a native reset', async () => {
    const { wrapper, form } = render()
    await wrapper.find('input').setValue('typed')
    ;(wrapper.find('form').element as HTMLFormElement).reset()
    form.values.email = 'prefill'
    await settle()
    await settle()
    expect(form.values.email).toBe('prefill')
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('prefill')
    expect(form.touched).toEqual({})
  })

  it('keeps the values when a reset listener cancels', async () => {
    const { wrapper, form } = render({}, `<Form :form="form" @reset="$event.preventDefault()">${fields}</Form>`)
    await wrapper.find('input').setValue('kept')
    ;(wrapper.find('form').element as HTMLFormElement).reset()
    await settle()
    expect(form.values.email).toBe('kept')
  })

  it('renders on the server', async () => {
    const app = createSSRApp(
      defineComponent({
        components,
        setup: () => ({ form: useForm({ initialValues: { email: '' }, onSubmit: () => {} }) }),
        template: `<Form :form="form"><ErrorSummary /><Field label="Email" v-bind="form.field('email')"><Input v-bind="form.control('email')" /></Field></Form>`,
      }),
    )
    const html = await renderToString(app)
    expect(html).toContain('<form')
    expect(html).not.toContain('error-summary')
  })
})

describe('Form contract', () => {
  beforeEach(() => configureStrictMode('throw'))

  const captured = async (child: () => unknown) => {
    const errors: string[] = []
    const Host = defineComponent({
      setup() {
        onErrorCaptured((e) => (errors.push(e.message), false))
        return child as () => never
      },
    })
    wrappers.push(mount(Host))
    await settle()
    return errors
  }

  it('requires a submit handler', async () => {
    const errors = await captured(() => h(Form, { form: useForm({ initialValues: {} }) }))
    expect(errors[0]).toMatch(/requires a submit handler/)
  })

  it('accepts either handler', async () => {
    const withOption = useForm({ initialValues: {}, onSubmit: () => {} })
    const bare = useForm({ initialValues: {} })
    expect(await captured(() => h('div', [h(Form, { form: withOption }), h(Form, { form: bare, onSubmit: () => {} })]))).toEqual([])
  })

  it('requires the form prop', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const errors = await captured(() => h(Form as never, {}))
    expect(errors[0]).toMatch(/requires the `form` prop/)
    warn.mockRestore()
  })
})

describe('Form with the built-in FormActions submit', () => {
  const submitOf = (w: VueWrapper) => w.get<HTMLButtonElement>('[data-slot=form-actions-submit]')
  it('keeps focus on the submit button while the submit runs', async () => {
    let finish = () => {}
    const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    const Host = defineComponent({
      setup() {
        const form = useForm({ initialValues: { name: 'Sample' }, onSubmit: save })
        return () => h(Form as never, { form } as never, { default: () => h(FormActions, { submitLabel: 'Save changes', loading: form.submitting }) })
      },
    })
    const w = mount(Host, { attachTo: document.body })
    submitOf(w).element.focus()
    await w.get('form').trigger('submit')
    await nextTick()
    expect(submitOf(w).attributes('aria-disabled')).toBe('true')
    expect(submitOf(w).element.disabled).toBe(false)
    expect(document.activeElement).toBe(submitOf(w).element)
    await submitOf(w).trigger('click')
    expect(save).toHaveBeenCalledOnce()
    finish()
    await flushPromises()
    expect(document.activeElement).toBe(submitOf(w).element)
    w.unmount()
  })
})
