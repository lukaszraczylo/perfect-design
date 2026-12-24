import type { ComputedRef, InjectionKey } from 'vue'

export interface ChatMessageLabels {
  youSaid: string
  assistantSaid: string
  systemMessage: string
  toolResult: string
  sending: string
  sent: string
  failed: string
  responding: string
  /** Link text of an image without `alt`. */
  image: string
  /** Screen-reader note after an image link. */
  imageHint: string
}

export const DEFAULT_LABELS: ChatMessageLabels = {
  youSaid: 'You said',
  assistantSaid: 'Assistant said',
  systemMessage: 'System message',
  toolResult: 'Tool result',
  sending: 'Sending',
  sent: 'Sent',
  failed: 'Failed to send',
  responding: 'Responding',
  image: 'Image',
  imageHint: '(image, opens in a new tab)',
}

export const CHAT_IMAGE_LABELS_KEY: InjectionKey<ComputedRef<ChatMessageLabels>> = Symbol('chat-image-labels')
