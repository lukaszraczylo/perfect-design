import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import CodeBlock from './CodeBlock.vue'

describe('CodeBlock line numbers', () => {
  it('splits the source a fixed number of times, not once per line', () => {
    const code = Array.from({ length: 300 }, (_, i) => `line ${i}`).join('\n')
    const spy = vi.spyOn(String.prototype, 'split')
    mount(CodeBlock, { props: { code, lineNumbers: true } })
    const splits = spy.mock.contexts.filter((c) => String(c) === code).length
    spy.mockRestore()
    expect(splits).toBeLessThanOrEqual(2)
  })
})
