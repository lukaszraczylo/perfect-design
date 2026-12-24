import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import { ConfigProvider } from '../../layout/ConfigProvider'
import { ChatMessage } from './index'

const inProvider = (labels: Record<string, string>, props: Record<string, unknown>) =>
  mount(ConfigProvider, { props: { labels }, slots: { default: () => h(ChatMessage, props) } })

describe('ChatMessage texts and markdown ids', () => {
  it('gives markdown headings no id, so a message cannot collide with the page', () => {
    const w = mount(ChatMessage, { props: { markdown: '# app' } })
    expect(w.find('h1').exists()).toBe(true)
    expect(w.find('h1').attributes('id')).toBeUndefined()
  })

  it('translates role, status and image link through the provider', () => {
    const w = inProvider(
      { 'chatMessage.youSaid': 'Du', 'chatMessage.failed': 'Fehler', 'chatMessage.image': 'Bild', 'chatMessage.imageHint': '(neuer Tab)' },
      { role: 'user', status: 'error', markdown: '![](https://example.com/a.png)' },
    )
    expect(w.find('[data-slot="chat-message-role"]').text()).toBe('Du:')
    expect(w.find('[data-slot="chat-message-status"]').text()).toBe('Fehler')
    expect(w.find('[data-slot="chat-message-image-link"]').text()).toBe('Bild (neuer Tab)')
  })

  it('the labels prop wins over the provider', () => {
    const w = inProvider({ 'chatMessage.sent': 'Gesendet' }, { status: 'sent', labels: { sent: 'Envoyé' } })
    expect(w.find('[data-slot="chat-message-status"]').text()).toBe('Envoyé')
  })
})
