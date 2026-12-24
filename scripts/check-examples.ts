/**
 * Type-checks every docs example as the complete component that the Code tab shows, so copied code compiles.
 *   pnpm check:examples [--match DataTable]
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { exampleSource } from '../docs/src/lib/example-source'
import { loadDocs } from './generate-llms'

const docsDir = resolve(import.meta.dirname, '../docs')
const out = join(docsDir, 'src/_examples')
const match = process.argv.includes('--match') ? process.argv[process.argv.indexOf('--match') + 1] : ''
const names = JSON.parse(readFileSync(join(docsDir, 'src/generated/exports.json'), 'utf8'))
const titles = new Map<string, string>()

function typecheck(): string {
  const result = spawnSync('./node_modules/.bin/vue-tsc', ['--noEmit', '--pretty', 'false', '-p', 'src/_examples/tsconfig.json'], { cwd: docsDir, encoding: 'utf8', maxBuffer: 1 << 28 })
  const text = `${result.stdout}${result.stderr}`
  if (result.status !== 0 && !text.includes('error TS')) throw new Error(text)
  return text
}

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
// Against the source, so the check needs no library build.
writeFileSync(join(out, 'tsconfig.json'), JSON.stringify({
  extends: '../../tsconfig.json',
  // Relative to the `baseUrl` of docs/tsconfig.json, which is docs/.
  compilerOptions: { paths: { '@perfect-design/ui': ['../packages/ui/src/index.ts'], '@ui/*': ['../packages/ui/src/*'], '@/*': ['./src/*'] } },
  include: ['./*.vue', '../*.d.ts'],
}))
let log = ''
try {
  const { sorted } = await loadDocs()
  for (const doc of sorted) {
    if (!doc.name.includes(match)) continue
    doc.examples.forEach((example, i) => {
      const file = `${doc.name}_${i}.vue`
      titles.set(file, `${doc.name}: ${example.title}`)
      writeFileSync(join(out, file), exampleSource(example, names))
    })
  }
  log = typecheck()
  // TypeScript stops at syntax errors, so check the rest without the files that have one.
  const unreadable = new Set([...log.matchAll(/_examples\/(\w+\.vue)\(.*error TS1\d{3}:/g)].map((m) => m[1]))
  for (const file of unreadable) rmSync(join(out, file))
  if (unreadable.size) log += typecheck()
} finally {
  rmSync(out, { recursive: true, force: true })
}

const errors = log.split('\n').filter((line) => line.includes('error TS'))
for (const line of errors) console.log(line.replace(/^(?:src\/_examples)\/(\w+\.vue)/, (_, file: string) => titles.get(file) ?? file))
console.log(`${titles.size} examples, ${errors.length} type errors`)
process.exit(errors.length ? 1 : 0)
