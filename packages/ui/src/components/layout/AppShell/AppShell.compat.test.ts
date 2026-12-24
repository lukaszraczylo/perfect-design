import { describe, expect, it } from 'vitest'
import type { AppShellSlotProps } from './index'

describe('AppShell types', () => {
  it('accepts a full slot props object written without close', () => {
    const slot: AppShellSlotProps = {
      collapsed: false,
      open: false,
      toggle: () => {},
      sidebarId: 'sidebar',
      expanded: true,
      triggerProps: { 'aria-controls': 'sidebar', 'aria-expanded': 'true' },
      collapsedEnd: false,
      openEnd: false,
      toggleEnd: () => {},
    }
    expect(slot.close).toBeUndefined()
  })
})
