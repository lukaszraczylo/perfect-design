import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { useFormReset } from './useFormReset'

const Control = defineComponent({
  props: { tag: { type: String, default: 'input' } },
  emits: ['restore'],
  setup(props, { emit }) {
    const el = ref<Element | null>(null)
    useFormReset(el, () => emit('restore'))
    return () => h(props.tag, { ref: el })
  },
})

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

function mountIn(tag = 'input') {
  const restore = vi.fn()
  const wrapper = mount(() => h('form', [h(Control, { tag, onRestore: restore })]), { attachTo: document.body })
  return { wrapper, restore, form: wrapper.element as HTMLFormElement }
}

describe('useFormReset', () => {
  it.each(['input', 'div'])('restores a <%s> control after the owning form resets', (tag) => {
    const { restore, form } = mountIn(tag)
    form.reset()
    expect(restore).not.toHaveBeenCalled()
    vi.runAllTimers()
    expect(restore).toHaveBeenCalledTimes(1)
  })

  it('ignores a cancelled reset', () => {
    const { restore, form } = mountIn()
    form.addEventListener('reset', (e) => e.preventDefault())
    form.reset()
    vi.runAllTimers()
    expect(restore).not.toHaveBeenCalled()
  })

  it('does nothing after unmount, also for a reset already in flight', () => {
    const { wrapper, restore, form } = mountIn()
    form.reset()
    wrapper.unmount()
    form.dispatchEvent(new Event('reset'))
    vi.runAllTimers()
    expect(restore).not.toHaveBeenCalled()
  })

  it('works without a form', () => {
    expect(() => mount(Control).unmount()).not.toThrow()
  })
})
