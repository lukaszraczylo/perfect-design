import { describe, expect, it } from 'vitest'
import type { CommandLabels } from './index'

describe('Command types', () => {
  it('accepts a full label object written without the loading text', () => {
    const labels: CommandLabels = { noResults: 'None', results: '{count} hits', resultsOne: '{count} hit' }
    expect(labels.loading).toBeUndefined()
  })
})
