import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import Blockquote from './Blockquote.vue'
import { isDev } from '../../../lib/dev'

vi.mock('../../../lib/dev', () => ({ isDev: vi.fn(() => false) }))

describe('Blockquote development warning', () => {
  it.each([[false, 0], [true, 1]])('follows the shared dev check (%s)', (dev, calls) => {
    vi.mocked(isDev).mockReturnValue(dev)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    mount(Blockquote, { props: { role: 'Editor' } })
    expect(warn).toHaveBeenCalledTimes(calls)
    warn.mockRestore()
  })
})
