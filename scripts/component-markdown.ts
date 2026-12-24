/** Writes `components/<group>/<slug>.md` next to every component page of the built site. Usage: component-markdown.ts <dist> */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { exampleSource } from '../docs/src/lib/example-source'
import { loadDocs, renderComponent, slug } from './generate-llms'
import { libraryExports } from './library-exports'

const dist = resolve(process.argv[2] ?? 'dist')
const names = libraryExports(resolve(import.meta.dirname, '..'))
const { sorted } = await loadDocs()
for (const doc of sorted) {
  const dir = join(dist, 'components', doc.group)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, `${slug(doc.name)}.md`), renderComponent(doc, (example) => exampleSource(example, names)))
}
console.log(`component markdown: ${sorted.length} files written to ${dist}`)
