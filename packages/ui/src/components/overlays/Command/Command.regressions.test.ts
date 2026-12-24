import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { ConfigProvider } from '../../layout/ConfigProvider'
import { Command, CommandDialog, CommandEmpty, CommandInput, CommandItem, CommandList } from './index'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})
const q = (s: string) => document.body.querySelector<HTMLElement>(s)
const settle = async () => {
  for (let i = 0; i < 4; i++) {
    await new Promise((r) => setTimeout(r, 0))
    await nextTick()
  }
}

describe('server search', () => {
  it('highlights results that arrive after typing', async () => {
    const items = ref<string[]>([])
    const picked = ref('')
    wrapper = mount(
      defineComponent(() => () =>
        h(Command, { shouldFilter: false, 'onUpdate:modelValue': (v: unknown) => (picked.value = String(v)) }, () => [
          h(CommandInput),
          h(CommandList, null, () => [h(CommandEmpty), ...items.value.map((v) => h(CommandItem, { key: v, value: v }, () => v))]),
        ]),
      ),
      { attachTo: document.body },
    )
    const input = q('input') as HTMLInputElement
    input.focus()
    await wrapper.find('input').setValue('al')
    await settle()
    for (const batch of [['alpha', 'alto'], ['album']]) {
      items.value = batch
      await settle()
      expect(q('[data-slot="command-item"][data-highlighted]')?.textContent).toBe(batch[0])
      expect(document.activeElement).toBe(input)
    }
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await settle()
    expect(picked.value).toBe('album')
  })

  it('does not take focus when there is no search field', async () => {
    const items = ref<string[]>([])
    wrapper = mount(
      defineComponent(() => () => [h('button', 'x'), h(Command, { shouldFilter: false }, () => h(CommandList, null, () => items.value.map((v) => h(CommandItem, { key: v, value: v }, () => v))))]),
      { attachTo: document.body },
    )
    q('button')!.focus()
    items.value = ['alpha']
    await settle()
    expect(document.activeElement).toBe(q('button'))
  })
})

describe('empty text', () => {
  const tree = (props: Record<string, unknown> = {}) => () => h(Command, props, () => h(CommandList, null, () => h(CommandEmpty)))

  it('uses the same label as the status: prop, then provider', async () => {
    wrapper = mount(defineComponent(() => () => h(ConfigProvider, { labels: { 'command.noResults': 'Nichts gefunden' } }, tree())))
    expect(wrapper.find('[data-slot="command-empty"]').text()).toBe('Nichts gefunden')
    wrapper.unmount()
    wrapper = mount(defineComponent(() => tree({ labels: { noResults: 'Keine Treffer' } })))
    expect(wrapper.find('[data-slot="command-empty"]').text()).toBe('Keine Treffer')
  })

  it('reads the provider outside a Command', () => {
    wrapper = mount(defineComponent(() => () => h(ConfigProvider, { labels: { 'command.noResults': 'Leer' } }, () => h(CommandEmpty))))
    expect(wrapper.text()).toBe('Leer')
  })
})

describe('dialog height', () => {
  it('lets the list shrink inside a short viewport', async () => {
    wrapper = mount(CommandDialog, { props: { open: true }, slots: { default: () => h(CommandList, null, () => h(CommandEmpty)) }, attachTo: document.body })
    await nextTick()
    const content = q('[data-slot="dialog-content"]')!.className.split(' ')
    expect(content).toContain('flex')
    expect(content).toContain('sm:max-h-[calc(100dvh-7rem)]')
    expect(q('[data-slot="command"]')!.className).toContain('min-h-0')
  })
})
