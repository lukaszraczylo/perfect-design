import { describe, expect, it } from 'vitest'
import { resizableHandleVariants } from './variants'

describe('ResizableHandle visibility', () => {
  it('draws the bar with the control border token, not the muted surface', () => {
    const cls = resizableHandleVariants({ variant: 'bar' }).split(/\s+/)
    expect(cls).toContain('bg-input')
    expect(cls).not.toContain('bg-muted')
  })

  it('keeps a disabled handle fully opaque and tinted with the control border token', () => {
    for (const variant of ['line', 'bar'] as const) {
      const cls = resizableHandleVariants({ variant }).split(/\s+/)
      expect(cls).toContain('data-[disabled]:bg-input')
      expect(cls).toContain('data-[disabled]:hover:bg-input')
      expect(cls).not.toContain('data-[disabled]:opacity-50')
    }
  })

  it.each(['line', 'bar'] as const)('rings a focused %s handle in both orientations and keeps the fill and forced-colors rules', (variant) => {
    for (const orientation of ['horizontal', 'vertical'] as const) {
      const cls = resizableHandleVariants({ variant, orientation }).split(/\s+/)
      expect(cls).toEqual(expect.arrayContaining(['focus-visible:ring-3', 'focus-visible:ring-ring/40', 'focus-visible:bg-ring', 'focus-visible:outline-hidden', 'relative', 'z-10']))
      expect(cls.some((c) => c.startsWith('forced-colors:'))).toBe(true)
    }
  })
})
