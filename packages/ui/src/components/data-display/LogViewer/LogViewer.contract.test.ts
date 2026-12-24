import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, onErrorCaptured } from 'vue'
import { configureStrictMode } from '../../../lib/contract'
import { LogViewer } from './index'

const errors: (Error & { rule?: string })[] = []

async function render(props: Record<string, unknown>) {
  errors.length = 0
  const Host = defineComponent({
    setup() {
      onErrorCaptured((error) => {
        errors.push(error)
        return false
      })
      return () => h(LogViewer as never, { label: 'Sample log', lines: ['Sample line'], ...props })
    },
  })
  const wrapper = mount(Host, { attachTo: document.body })
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  wrapper.unmount()
}

beforeEach(() => configureStrictMode('throw'))
afterEach(() => {
  configureStrictMode('off')
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('LogViewer contract', () => {
  it.each([undefined, '  '])('throws a ContractError without an accessible name (label %j)', async (label) => {
    await render({ label })
    expect(errors.map((e) => [e.name, e.rule])).toEqual([['ContractError', 'requires-label-or-aria-label-or-aria-labelledby']])
  })

  it.each([{ label: 'Sample log' }, { label: undefined, 'aria-label': 'Sample log' }, { label: undefined, 'aria-labelledby': 'heading' }])('accepts the name %j', async (name) => {
    await render(name)
    expect(errors).toEqual([])
  })

  it.each([undefined, 'one line'])('throws a ContractError when `lines` is %j', async (lines) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await render({ lines })
    expect(errors.map((e) => [e.name, e.rule])).toContainEqual(['ContractError', 'requires-lines'])
  })

  it('accepts an empty array', async () => {
    await render({ lines: [] })
    expect(errors).toEqual([])
  })
})
