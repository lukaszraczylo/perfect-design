/**
 * Every contract rule is asserted by id, so deleting one check fails here even when the component has other checks.
 */
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, nextTick } from 'vue'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { configureStrictMode, ContractError, getStrictMode } from '../lib/contract'
import { allComponents } from '../registry'
import { CASES, type Case } from './requires-cases'

async function raised([component, , template, data]: Case): Promise<string[]> {
  const rules: string[] = []
  const errorHandler = (error: unknown) => {
    if (error instanceof ContractError) rules.push(error.rule)
  }
  const Broken = defineComponent({ components: allComponents, setup: () => ({ ...data }), template: template || `<${component} />` })
  const spies = (['warn', 'error'] as const).map((level) => vi.spyOn(console, level).mockImplementation(() => {}))
  const plugins = data?.withoutPinia ? [] : [createPinia()]
  if (data?.withoutPinia) setActivePinia(undefined)
  let wrapper: VueWrapper | undefined
  try {
    try {
      wrapper = mount(Broken, { global: { plugins, config: { errorHandler } }, attachTo: document.body })
    } catch (error) {
      // test-utils rethrows what a synchronous mounted hook threw.
      errorHandler(error)
    }
    for (let i = 0; i < 4; i++) await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
  } finally {
    wrapper?.unmount()
    document.body.innerHTML = ''
    spies.forEach((spy) => spy.mockRestore())
  }
  return rules
}

const previous = getStrictMode()
beforeAll(() => configureStrictMode('throw'))
afterAll(() => configureStrictMode(previous))

describe('contract rules', () => {
  it.each(CASES.map((c) => [c[0], c[1], c] as const))('%s %s', async (_component, rule, c) => {
    expect(await raised(c)).toContain(rule)
  })
})
