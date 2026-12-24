import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { focusRing } from './styles'

const SOURCE = join(__dirname, '..')

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : /(?<!\.test)\.(ts|vue)$/.test(e.name) ? [join(dir, e.name)] : [],
  )

/** `outline-hidden` without a focus variant: forced colours paints it as a solid outline at rest. */
const AT_REST = /(?:^|[\s'"`])(?:\[&_[\w-]+\]:)?outline-hidden(?=[\s'"`]|$)/

describe('focus outline at rest', () => {
  it('focusRing hides the outline only while focused', () => {
    expect(focusRing.split(' ')).toContain('focus-visible:outline-hidden')
    expect(focusRing.split(' ')).not.toContain('outline-hidden')
  })

  it('no component or shared class applies outline-hidden at rest', () => {
    const hits = [...files(join(SOURCE, 'components')), ...files(join(SOURCE, 'lib'))].flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((line, i) => (!/^\s*(\*|\/\/|\/\*)/.test(line) && !/(?<!\[)`outline-hidden`/.test(line) && AT_REST.test(line) ? [`${file.slice(SOURCE.length + 1)}:${i + 1}`] : [])),
    )
    expect(hits).toEqual([])
  })
})

describe('focus outline that has a width', () => {
  it('also has a style wherever the same element hides the outline', () => {
    const hits = files(join(SOURCE, 'components')).flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((line, i) => {
          if (!line.includes('focus-visible:outline-hidden')) return []
          const widths = [...line.matchAll(/(?<![\w-])((?:forced-colors:)?focus-visible:)outline-[124](?![\w-])/g)]
          return widths.some(([, v]) => !line.includes(`${v}outline-solid`) && !line.includes('forced-colors:focus-visible:outline-solid')) ? [`${file.slice(SOURCE.length + 1)}:${i + 1}`] : []
        }),
    )
    expect(hits).toEqual([])
  })
})
