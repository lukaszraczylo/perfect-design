import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import Editable from './Editable.vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'

type W = ReturnType<typeof mount>
const preview = (w: W) => w.find('[data-slot=editable-preview]')
const field = (w: W) => w.find('[data-slot=editable-input]')
const open = async (w: W) => {
  await preview(w).trigger('click')
  await flushPromises()
}
const make = (props: Record<string, unknown> = {}) => mount(Editable, { props: { ariaLabel: 'Name', modelValue: 'a', ...props }, attachTo: document.body })
const updates = (w: W) => w.emitted('update:modelValue') ?? []

describe('Editable external changes and composition', () => {
  it('does not overwrite a newer server value with an untouched draft', async () => {
    const w = make({ modelValue: 'old' })
    await open(w)
    await w.setProps({ modelValue: 'from server' })
    await field(w).trigger('blur')
    expect(updates(w)).toHaveLength(0)
    expect(preview(w).text()).toBe('from server')
    w.unmount()
  })

  it.each([{ isComposing: true }, { keyCode: 229 }])('keeps the draft on an Escape that cancels composition (%o)', async (init) => {
    const w = make()
    await open(w)
    await field(w).setValue('とう')
    await field(w).trigger('keydown', { key: 'Escape', ...init })
    expect(field(w).exists()).toBe(true)
    w.unmount()
  })

  it('snaps back when the parent keeps the old value', async () => {
    const w = make()
    await open(w)
    await field(w).setValue('zz')
    await field(w).trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(preview(w).text()).toBe('a')
    w.unmount()
  })
})

describe('Editable native form attributes', () => {
  it('passes maxlength, inputmode and autocomplete to the editor', async () => {
    const w = make({ maxlength: 10, inputmode: 'email', autocomplete: 'nickname' })
    await open(w)
    expect(field(w).attributes()).toMatchObject({ maxlength: '10', inputmode: 'email', autocomplete: 'nickname' })
    w.unmount()
  })

  it('submits `name` with a form and restores it on reset', async () => {
    const Host = defineComponent({
      data: () => ({ v: 'a' }),
      render() {
        return h('form', [h(Editable, { ariaLabel: 'N', name: 'title', modelValue: this.v, 'onUpdate:modelValue': (v: string) => (this.v = v) })])
      },
    })
    const w = mount(Host, { attachTo: document.body })
    const form = w.element as HTMLFormElement
    expect(new FormData(form).get('title')).toBe('a')
    await open(w)
    await field(w).setValue('b')
    await field(w).trigger('blur')
    await flushPromises()
    expect(new FormData(form).get('title')).toBe('b')
    form.reset()
    await new Promise((r) => setTimeout(r))
    await flushPromises()
    expect(w.vm.v).toBe('a')
    w.unmount()
  })
})

describe('Editable validate and save', () => {
  const type = async (w: W, text: string) => {
    await open(w)
    await field(w).setValue(text)
    await field(w).trigger('keydown', { key: 'Enter' })
    await flushPromises()
  }

  it('keeps the editor open with the message of `validate`', async () => {
    const w = make({ validate: (v: string) => (v.includes(' ') ? 'No spaces' : true) })
    await type(w, 'two words')
    expect(updates(w)).toHaveLength(0)
    const error = w.find('[data-slot=editable-error]')
    expect(error.text()).toBe('No spaces')
    expect(error.attributes('role')).toBe('alert')
    expect(field(w).attributes('aria-invalid')).toBe('true')
    expect(field(w).attributes('aria-describedby')).toContain(error.attributes('id'))
    await field(w).setValue('word')
    expect(w.find('[data-slot=editable-error]').exists()).toBe(false)
    await field(w).trigger('keydown', { key: 'Enter' })
    expect(updates(w)).toEqual([['word']])
    w.unmount()
  })

  it('uses the invalid label when `validate` returns false', async () => {
    const w = make({ validate: () => false, labels: { invalid: 'Nope' } })
    await type(w, 'x')
    expect(w.find('[data-slot=editable-error]').text()).toBe('Nope')
    w.unmount()
  })

  it('waits for `save`, shows the pending state and then commits', async () => {
    let done!: () => void
    const saved: string[] = []
    const w = make({ save: (v: string) => (saved.push(v), new Promise<void>((r) => (done = r))) })
    await type(w, 'b')
    expect(w.attributes('data-pending')).toBeDefined()
    expect(field(w).attributes('aria-busy')).toBe('true')
    expect(field(w).attributes('readonly')).toBeDefined()
    expect(w.find('[data-slot=editable-status]').text()).toBe('Saving')
    await field(w).trigger('keydown', { key: 'Escape' })
    await field(w).trigger('blur')
    expect(saved).toEqual(['b'])
    expect(updates(w)).toHaveLength(0)
    done()
    await flushPromises()
    expect(updates(w)).toEqual([['b']])
    expect(field(w).exists()).toBe(false)
    expect(w.find('[data-slot=editable-status]').text()).toContain('Saved')
    w.unmount()
  })

  it('stays in edit mode and reports a failed save', async () => {
    const failure = new Error('Name is taken')
    const w = make({ save: () => Promise.reject(failure) })
    await type(w, 'b')
    expect(w.find('[data-slot=editable-error]').text()).toBe('Name is taken')
    expect(w.emitted('save-error')).toEqual([[failure]])
    expect(updates(w)).toHaveLength(0)
    expect(w.attributes('data-pending')).toBeUndefined()
    await field(w).trigger('keydown', { key: 'Escape' })
    expect(preview(w).text()).toBe('a')
    w.unmount()
  })

  it('handles a synchronous throw with the translatable fallback', async () => {
    const w = mount(
      defineComponent({ render: () => h(ConfigProvider, { labels: { 'editable.saveFailed': 'Nicht gespeichert' } }, { default: () => h(Editable, { ariaLabel: 'N', modelValue: 'a', save: () => { throw 0 } }) }) }),
      { attachTo: document.body },
    )
    await type(w, 'b')
    expect(w.find('[data-slot=editable-error]').text()).toBe('Nicht gespeichert')
    w.unmount()
  })

  it('skips `validate` and `save` for an unchanged draft', async () => {
    let calls = 0
    const w = make({ validate: () => (calls++, false), save: () => calls++ })
    await open(w)
    await field(w).trigger('blur')
    expect(calls).toBe(0)
    expect(field(w).exists()).toBe(false)
    w.unmount()
  })
})
