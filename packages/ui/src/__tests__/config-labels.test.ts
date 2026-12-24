import { beforeAll, describe, expect, it } from 'vitest'
import { pluralKeys } from '../lib/plural'
import { CONFIG_LABEL_KEYS } from '../components/layout/ConfigProvider/labelKeys'
import providerDoc from '../components/layout/ConfigProvider/ConfigProvider.docs'
import { labelReads, script, sources, type Read } from './label-reads'

/** Every `<prefix>.<name>` a component reads, plural category forms included. */
const keysOf = ({ prefix, names, plurals }: Read) => [...new Set([...names, ...plurals.flatMap(pluralKeys)])].map((name) => `${prefix}.${name}`)

const registered = new Set(
  Object.entries(CONFIG_LABEL_KEYS as Record<string, readonly string[]>).flatMap(([prefix, names]) => names.flatMap((name) => (name.endsWith('*') ? pluralKeys(name.slice(0, -1)) : [name])).map((name) => `${prefix}.${name}`)),
)

describe('ConfigProvider label keys', () => {
  let reads: Read[] = []
  beforeAll(async () => {
    reads = await labelReads()
  })

  it('finds every useConfigLabels and useConfigText call', () => {
    const calls = Object.entries(sources).reduce((sum, [file, source]) => (file.endsWith('ConfigProvider/config.ts') ? sum : sum + (script(file, source).match(/\buseConfig(Labels|Text)\(/g)?.length ?? 0)), 0)
    expect(calls).toBeGreaterThan(80)
    expect(reads).toHaveLength(calls)
  })

  it('registers every key a component reads', () => {
    const missing = reads.flatMap((read) => keysOf(read).filter((key) => !registered.has(key)).map((key) => `${key} (${read.file})`))
    expect(missing).toEqual([])
  })

  it('registers no key that nothing reads', () => {
    const read = new Set(reads.flatMap(keysOf))
    expect([...registered].filter((key) => !read.has(key))).toEqual([])
  })

  it('lists every registered key in the ConfigProvider docs', () => {
    const listed = new Set<string>()
    for (const [, prefix, names] of providerDoc.description!.matchAll(/`([\w.]+)\.((?:\w+\*?)(?:\|\w+\*?)*)`/g)) {
      for (const name of names!.split('|')) for (const key of name.endsWith('*') ? pluralKeys(name.slice(0, -1)) : [name]) listed.add(`${prefix}.${key}`)
    }
    expect(reads.flatMap(keysOf).filter((key) => !listed.has(key))).toEqual([])
  })
})
