import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import { ChatReasoning } from './index'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})
const make = (props: Record<string, unknown> = {}, slots: Record<string, string> = {}) => {
  const w = mount(ChatReasoning, { props: { text: 'Compare the two queues.', ...props }, slots, attachTo: document.body })
  wrapper = w
  return w
}
const title = (w: VueWrapper) => w.find('[data-slot="chat-reasoning-title"]').text()
const trigger = (w: VueWrapper) => w.find('[data-slot="chat-reasoning-trigger"]')

describe('ChatReasoning', () => {
  it('is closed with a plain title and opens to the text', async () => {
    const w = make()
    expect(w.attributes('data-slot')).toBe('chat-reasoning')
    expect(title(w)).toBe('Reasoning')
    expect(w.text()).not.toContain('Compare')
    await trigger(w).trigger('click')
    expect(w.emitted('update:open')).toEqual([[true]])
    expect(w.find('[data-slot="chat-reasoning-content"]').text()).toBe('Compare the two queues.')
  })

  it('lets the default slot replace the text', () => {
    expect(make({ defaultOpen: true }, { default: 'From the slot' }).text()).toContain('From the slot')
  })

  it.each([
    [1, 'Thought for 1 second'],
    [12.4, 'Thought for 12 seconds'],
    [0.2, 'Thought for 1 second'],
    [1500, 'Thought for 1,500 seconds'],
    [-3, 'Reasoning'],
    [Number.NaN, 'Reasoning'],
  ])('duration %s reads "%s"', (duration, text) => {
    expect(title(make({ duration }))).toBe(text)
  })

  it('uses durationLabel as given', () => {
    expect(title(make({ duration: 5, durationLabel: 'Took a moment' }))).toBe('Took a moment')
  })

  it('shows a streaming state and announces it, then the duration', async () => {
    const w = make({ streaming: true })
    await nextTick()
    expect(title(w)).toBe('Thinking')
    expect(w.attributes('aria-busy')).toBe('true')
    expect(w.find('[data-slot="typing-indicator"]').exists()).toBe(true)
    expect(w.findAll('[role="status"]')).toHaveLength(1)
    expect(w.find('[role="status"]').text()).toBe('Thinking')
    await w.setProps({ streaming: false, duration: 4 })
    expect(w.attributes('aria-busy')).toBeUndefined()
    expect(w.find('[role="status"]').text()).toBe('Thought for 4 seconds')
  })

  it('stays silent when it mounts finished', async () => {
    const w = make({ duration: 4 })
    await nextTick()
    expect(w.find('[role="status"]').text()).toBe('')
  })

  it('renders no toggle without text', () => {
    const w = make({ text: '' })
    expect(w.find('button').exists()).toBe(false)
    expect(title(w)).toBe('Reasoning')
  })

  it('reads provider labels, locale and plural forms', () => {
    const w = mount(ConfigProvider, {
      props: { locale: 'de', labels: { 'chatReasoning.thoughtFor': '{count} Sekunden nachgedacht' } },
      slots: { default: () => h(ChatReasoning, { duration: 1500 }) },
    })
    wrapper = w
    expect(w.text()).toContain('1.500 Sekunden nachgedacht')
  })

  it('follows a controlled open prop and merges class', async () => {
    const w = make({ open: true, class: 'rounded-none' })
    expect(w.text()).toContain('Compare')
    expect(w.classes()).toContain('rounded-none')
    await w.setProps({ open: false })
    expect(trigger(w).attributes('aria-expanded')).toBe('false')
  })
})
