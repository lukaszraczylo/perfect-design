import { afterEach, describe, expect, it, vi } from 'vitest'
import { isDev } from './dev'
import source from './dev.ts?raw'

afterEach(() => vi.unstubAllEnvs())

describe('isDev', () => {
  it.each([
    ['development', true],
    ['test', true],
    ['production', false],
    ['staging', false],
  ])('NODE_ENV %s gives %s', (env, expected) => {
    vi.stubEnv('NODE_ENV', env)
    expect(isDev()).toBe(expected)
  })

  it('is false, without throwing, where there is no process', () => {
    const real = globalThis.process
    vi.stubGlobal('process', undefined)
    try {
      expect(isDev()).toBe(false)
    } finally {
      vi.stubGlobal('process', real)
      vi.unstubAllGlobals()
    }
  })

  it('leaves the decision to the consumer bundler: no import.meta.env, which the library build would freeze', () => {
    expect(source).not.toContain('import.meta')
    expect(source).toContain('process.env.NODE_ENV')
  })
})
