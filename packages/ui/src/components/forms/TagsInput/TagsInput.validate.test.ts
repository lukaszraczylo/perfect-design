import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import TagsInput from './TagsInput.vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'

type W = ReturnType<typeof mount>
const input = (w: W) => w.find('[data-slot=tags-input-input]')
const tags = (w: W) => w.findAll('[data-slot=tags-input-item-text]').map((t) => t.text())
const enter = async (w: W, text: string) => {
  await input(w).setValue(text)
  await input(w).trigger('keydown', { key: 'Enter' })
  await flushPromises()
}
const paste = async (w: W, text: string) => {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } })
  input(w).element.dispatchEvent(event)
  await flushPromises()
}
const make = (props: Record<string, unknown> = {}) => mount(TagsInput, { props: { ariaLabel: 'Tags', ...props }, attachTo: document.body })

describe('TagsInput paste', () => {
  it('drops empty segments before they take a slot', async () => {
    const w = make({ addOnPaste: true, max: 2 })
    await paste(w, 'a,,b')
    expect(tags(w)).toEqual(['a', 'b'])
    expect(w.emitted('reject')).toBeUndefined()
    w.unmount()
  })

  it('reports nothing for trailing delimiters', async () => {
    const w = make({ addOnPaste: true })
    await paste(w, 'x,,,')
    expect(tags(w)).toEqual(['x'])
    expect(w.emitted('reject')).toBeUndefined()
    expect(w.emitted('update:modelValue')).toEqual([[['x']]])
    w.unmount()
  })

  it('still rejects duplicates and overflow', async () => {
    const w = make({ addOnPaste: true, max: 2 })
    await paste(w, 'a, a ,b,c')
    expect(tags(w)).toEqual(['a', 'b'])
    expect(w.emitted('reject')).toEqual([[{ value: 'a', reason: 'duplicate' }], [{ value: 'c', reason: 'max' }]])
    expect(w.emitted('add')).toEqual([['a'], ['b']])
    w.unmount()
  })
})

describe('TagsInput normalize and validate', () => {
  const email = (t: string) => t.includes('@') || 'Enter an email address'

  it('normalizes typed and pasted tags, so duplicates match', async () => {
    const w = make({ addOnPaste: true, normalize: (t: string) => t.toLowerCase() })
    await enter(w, 'Host-A')
    await paste(w, 'HOST-A,Host-B')
    expect(tags(w)).toEqual(['host-a', 'host-b'])
    expect(w.emitted('duplicate')).toEqual([['host-a']])
    w.unmount()
  })

  it('keeps a rejected entry in the input and says why', async () => {
    const w = make({ validate: email })
    await enter(w, 'nobody')
    expect(tags(w)).toEqual([])
    expect((input(w).element as HTMLInputElement).value).toBe('nobody')
    expect(w.emitted('reject')).toEqual([[{ value: 'nobody', reason: 'invalid', message: 'Enter an email address' }]])
    const error = w.find('[data-slot=tags-input-error]')
    expect(error.text()).toBe('Enter an email address')
    expect(input(w).attributes('aria-describedby')).toContain(error.attributes('id'))
    expect(input(w).attributes('aria-invalid')).toBe('true')
    expect(w.find('[data-slot=tags-input-status]').text()).toBe('Enter an email address')
    await input(w).setValue('nobody@')
    expect(w.find('[data-slot=tags-input-error]').exists()).toBe(false)
    w.unmount()
  })

  it('checks the delimiter and blur paths', async () => {
    const w = make({ validate: email, addOnBlur: true })
    await input(w).setValue('bad,')
    input(w).element.dispatchEvent(new InputEvent('input', { data: ',', bubbles: true }))
    await flushPromises()
    expect(tags(w)).toEqual([])
    expect((input(w).element as HTMLInputElement).value).toBe('bad')
    ;(input(w).element as HTMLInputElement).focus()
    ;(input(w).element as HTMLInputElement).blur()
    await flushPromises()
    expect(tags(w)).toEqual([])
    expect((input(w).element as HTMLInputElement).value).toBe('bad')
    await enter(w, 'a@b')
    expect(tags(w)).toEqual(['a@b'])
    w.unmount()
  })

  it('skips invalid pasted entries and uses the translatable fallback', async () => {
    const w = mount(
      defineComponent({ render: () => h(ConfigProvider, { labels: { 'tagsInput.invalid': 'Abgelehnt' } }, { default: () => h(TagsInput, { ariaLabel: 'T', addOnPaste: true, validate: (t: string) => t !== 'no' }) }) }),
      { attachTo: document.body },
    )
    await paste(w, 'yes,no')
    expect(tags(w)).toEqual(['yes'])
    expect(w.find('[data-slot=tags-input-status]').text()).toContain('Abgelehnt: no')
    w.unmount()
  })
})

describe('TagsInput controlled and reset', () => {
  it('snaps back when the parent keeps the old tags', async () => {
    const w = make({ modelValue: ['a'] })
    await enter(w, 'b')
    expect(tags(w)).toEqual(['a'])
    w.unmount()
  })

  it('restores the initial tags on form reset', async () => {
    const Host = defineComponent({
      data: () => ({ v: ['a'] as string[] }),
      render() {
        return h('form', [h(TagsInput, { ariaLabel: 'T', modelValue: this.v, 'onUpdate:modelValue': (v: string[]) => (this.v = v) })])
      },
    })
    const w = mount(Host, { attachTo: document.body })
    await enter(w, 'b')
    expect(w.vm.v).toEqual(['a', 'b'])
    ;(w.element as HTMLFormElement).reset()
    await new Promise((r) => setTimeout(r))
    await flushPromises()
    expect(w.vm.v).toEqual(['a'])
    expect(tags(w)).toEqual(['a'])
    w.unmount()
  })
})
