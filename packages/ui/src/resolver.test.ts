import { describe, expect, it } from 'vitest'
import { COMPONENT_NAMES } from './component-names'
import * as ui from './index'
import { PerfectDesignResolver } from './resolver'

describe('PerfectDesignResolver', () => {
  it('resolves a component and a compound part to the package', () => {
    const { resolve, type } = PerfectDesignResolver()
    expect(type).toBe('component')
    expect(resolve('Button')).toEqual({ name: 'Button', from: '@perfect-design/ui' })
    expect(resolve('CardHeader')).toEqual({ name: 'CardHeader', from: '@perfect-design/ui' })
  })

  it.each(['RouterLink', 'buttonVariants', 'useThemeStore', '', 'button'])('leaves %s alone', (tag) => {
    expect(PerfectDesignResolver().resolve(tag)).toBeUndefined()
  })

  it('takes a prefix, and then only prefixed tags', () => {
    const { resolve } = PerfectDesignResolver({ prefix: 'Pd' })
    expect(resolve('PdButton')).toEqual({ name: 'Button', from: '@perfect-design/ui' })
    expect(resolve('Button')).toBeUndefined()
  })

  it('knows names that the package exports', () => {
    expect(COMPONENT_NAMES.filter((name) => !(name in ui))).toEqual([])
    expect(COMPONENT_NAMES.length).toBeGreaterThan(300)
  })
})
