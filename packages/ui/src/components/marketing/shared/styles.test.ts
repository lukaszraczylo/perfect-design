import { describe, expect, it } from 'vitest'
import { insetFocus } from './styles'

describe('marketing shared styles and samples', () => {
  it('insetFocus draws an inset outline so frames never clip it', () => {
    expect(insetFocus).toContain('focus-visible:outline-2')
    expect(insetFocus).toContain('-outline-offset-2')
  })
  it('insetFocus sets the outline style under the same variant as the width, and nothing at rest', () => {
    const tokens = insetFocus.split(' ')
    expect(tokens.filter((t) => /^focus-visible:outline-(2|solid)$/.test(t))).toHaveLength(2)
    expect(tokens).toContain('focus-visible:outline-ring')
    expect(tokens.every((t) => t.startsWith('focus-visible:'))).toBe(true)
  })
})
