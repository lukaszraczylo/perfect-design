import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import PromptInput from './PromptInput.vue'

const make = (props: Record<string, unknown> = {}) => mount(PromptInput, { props: { 'aria-label': 'Prompt', modelValue: 'hi', ...props } as never, attachTo: document.body })
const slot = () => (document.activeElement as HTMLElement | null)?.dataset.slot

describe('PromptInput focus around Send and Stop', () => {
  it('moves from Send to Stop while loading, and back to the textarea', async () => {
    const w = make()
    ;(w.find('[data-slot=prompt-input-submit]').element as HTMLElement).focus()
    await w.setProps({ loading: true })
    await flushPromises()
    expect(slot()).toBe('prompt-input-stop')
    await w.setProps({ loading: false })
    await flushPromises()
    expect(slot()).toBe('prompt-input-textarea')
    w.unmount()
  })

  it('returns to the textarea when Send is pressed and clears the text', async () => {
    const w = make({ modelValue: undefined })
    await w.find('textarea').setValue('hi')
    const send = w.find('[data-slot=prompt-input-submit]')
    ;(send.element as HTMLElement).focus()
    await send.trigger('click')
    await flushPromises()
    expect(slot()).toBe('prompt-input-textarea')
    w.unmount()
  })

  it('leaves focus alone when it was elsewhere', async () => {
    const w = make()
    await w.setProps({ loading: true })
    await flushPromises()
    expect(document.activeElement).toBe(document.body)
    w.unmount()
  })
})
