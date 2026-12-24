import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, onErrorCaptured } from 'vue'
import { configureStrictMode } from '../../../lib/contract'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import { ChatTool } from './index'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  configureStrictMode('off')
})
const make = (props: Record<string, unknown> = {}, slots: Record<string, string> = { input: 'query: 1', output: '3 rows' }) => {
  const w = mount(ChatTool, { props: { name: 'search_docs', ...props }, slots, attachTo: document.body })
  wrapper = w
  return w
}
const slot = (w: VueWrapper, part: string) => w.find(`[data-slot="chat-tool-${part}"]`)

describe('ChatTool', () => {
  it('renders the name, a pending status in text and icon, and stays closed', () => {
    const w = make()
    expect(w.attributes('data-slot')).toBe('chat-tool')
    expect(slot(w, 'name').text()).toBe('search_docs')
    expect(slot(w, 'status').text()).toBe('Waiting')
    expect(slot(w, 'icon').find('svg').exists()).toBe(true)
    expect(slot(w, 'trigger').attributes('aria-expanded')).toBe('false')
    expect(w.text()).not.toContain('3 rows')
  })

  it.each([
    ['running', 'Running'],
    ['done', 'Done'],
    ['error', 'Failed'],
    ['bogus', 'Waiting'],
  ])('status %s reads %s', (status, text) => {
    const w = make({ status })
    expect(slot(w, 'status').text()).toBe(text)
    expect(w.attributes('aria-busy')).toBe(status === 'running' ? 'true' : undefined)
  })

  it('opens on click, shows both sections and emits update:open', async () => {
    const w = make()
    await slot(w, 'trigger').trigger('click')
    expect(w.emitted('update:open')).toEqual([[true]])
    expect(slot(w, 'input').text()).toContain('Input')
    expect(slot(w, 'input').text()).toContain('query: 1')
    expect(slot(w, 'output').text()).toContain('Output')
    expect(slot(w, 'output').text()).toContain('3 rows')
  })

  it('follows a controlled open prop', async () => {
    const w = make({ open: false })
    await slot(w, 'trigger').trigger('click')
    expect(w.emitted('update:open')).toEqual([[true]])
    expect(slot(w, 'trigger').attributes('aria-expanded')).toBe('false')
    await w.setProps({ open: true })
    expect(slot(w, 'trigger').attributes('aria-expanded')).toBe('true')
  })

  it('starts open with defaultOpen', () => {
    expect(make({ defaultOpen: true }).text()).toContain('3 rows')
  })

  it('renders no toggle without input or output', () => {
    const w = make({}, {})
    expect(w.find('button').exists()).toBe(false)
    expect(slot(w, 'name').text()).toBe('search_docs')
  })

  it('announces status changes once, not the status it mounted with', async () => {
    const w = make({ status: 'done' })
    await nextTick()
    const live = w.findAll('[role="status"]')
    expect(live).toHaveLength(1)
    expect(live[0]!.text()).toBe('')
    await w.setProps({ status: 'error' })
    expect(live[0]!.text()).toBe('search_docs: Failed')
  })

  it('announces a call that mounts running', async () => {
    const w = make({ status: 'running' })
    await nextTick()
    expect(w.find('[role="status"]').text()).toBe('search_docs: Running')
  })

  it('translates through the labels prop and the provider, prop first', () => {
    const w = mount(ConfigProvider, {
      props: { labels: { 'chatTool.done': 'Fertig', 'chatTool.input': 'Eingabe' } },
      slots: { default: () => h(ChatTool, { name: 'x', status: 'done', defaultOpen: true, labels: { input: 'Entrée' } }, { input: () => 'a' }) },
    })
    wrapper = w
    expect(w.text()).toContain('Fertig')
    expect(w.text()).toContain('Entrée')
  })

  it('merges class and passes attributes to the root', () => {
    const w = make({ class: 'rounded-none', id: 'tool-1' })
    expect(w.classes()).toContain('rounded-none')
    expect(w.classes()).not.toContain('rounded-lg')
    expect(w.attributes('id')).toBe('tool-1')
  })

  it('requires a name in strict mode', async () => {
    configureStrictMode('throw')
    const errors: string[] = []
    wrapper = mount(
      defineComponent({
        setup() {
          onErrorCaptured((e) => (errors.push(e.message), false))
          return () => h(ChatTool, { name: ' ' })
        },
      }),
    )
    await nextTick()
    await nextTick()
    expect(errors.join()).toMatch(/ChatTool: requires a non-empty `name`/)
  })
})
