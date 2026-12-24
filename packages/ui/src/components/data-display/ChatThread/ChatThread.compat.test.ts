import { describe, expect, it } from 'vitest'
import type { ChatThreadLabels } from './index'

describe('ChatThread types', () => {
  it('accepts a full label object written without the new-messages divider', () => {
    const labels: ChatThreadLabels = {
      jump: 'Jump',
      unread: (n) => `${n} new`,
      loadOlder: 'Older',
      loadingOlder: 'Loading',
      typing: 'Typing',
      typingBy: (name) => `${name} types`,
      empty: 'Empty',
      newMessages: (n) => `${n} messages`,
    }
    expect(labels.newDivider).toBeUndefined()
  })
})
