import { describe, expect, it } from 'vitest'
import { safeHref } from './safe-href'

describe('safeHref', () => {
  it.each(['/users/3', '#top', '?page=2', 'https://example.com/a:b', 'mailto:a@example.com', 'tel:+441632960000', 'slack://channel', 'javascript/guide', '/data:1'])(
    'keeps %s',
    (url) => {
      expect(safeHref(url)).toBe(url)
    },
  )

  it.each([
    'javascript:alert(1)',
    'JAVA\nSCRIPT:alert(1)',
    'java\tscript:alert(1)',
    '\u0001javascript:alert(1)',
    '  javascript:alert(1)',
    'vbscript:x',
    'data:text/html,<script>alert(1)</script>',
  ])('drops %j', (url) => {
    expect(safeHref(url)).toBeUndefined()
  })

  it.each([undefined, null, '', '   ', 3, {}])('drops a value that is not a URL (%s)', (url) => {
    expect(safeHref(url)).toBeUndefined()
  })
})
