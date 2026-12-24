import { expect, it } from 'vitest'
import { yamlStringify } from './yamlStringify'

it('quotes a string that ends in several newlines so none is lost', () => {
  expect(yamlStringify({ k: 'a\n\n' })).toBe('k: "a\\n\\n"')
})
