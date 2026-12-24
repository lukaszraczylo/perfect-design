// Type-checks an app that installs the packed tarball, under both module resolutions consumers use.
// Needs a built library (pnpm --filter @perfect-design/ui build). Needs no network.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ui = join(root, 'packages/ui')
const fixture = join(root, 'scripts/fixtures/consumer')
// Only what a consumer installs: a type that reaches for anything else must fail here.
const INSTALLED = ['vue', 'pinia', 'reka-ui', 'tailwind-merge']
const RESOLUTIONS = [
  { moduleResolution: 'bundler', module: 'ESNext' },
  { moduleResolution: 'nodenext', module: 'nodenext' },
]

// A dependency's own declaration bugs (located in the store, not in our tarball) are not ours to gate on.
const isThirdParty = (line) => /^\S*node_modules\/\.pnpm\/\S*\(\d+,\d+\): error /.test(line)

function typeErrors(app) {
  try {
    execFileSync(join(ui, 'node_modules/.bin/vue-tsc'), ['--noEmit', '--pretty', 'false', '-p', app], {
      cwd: app,
      stdio: 'pipe',
    })
    return []
  } catch (error) {
    const lines = `${error.stdout}${error.stderr}`.split('\n').filter(Boolean)
    if (!lines.some((line) => line.includes('error TS'))) return lines
    return lines.filter((line, i) => {
      const head = line.startsWith(' ') ? lines.slice(0, i).findLast((l) => !l.startsWith(' ')) : line
      return !isThirdParty(head)
    })
  }
}

const app = mkdtempSync(join(tmpdir(), 'pd-consumer-'))
let failed = false
try {
  const installed = join(app, 'node_modules/@perfect-design/ui')
  mkdirSync(installed, { recursive: true })
  execFileSync('pnpm', ['pack', '--pack-destination', app], { cwd: ui, stdio: 'pipe' })
  const tarball = execFileSync('ls', [app]).toString().split('\n').find((name) => name.endsWith('.tgz'))
  execFileSync('tar', ['-xzf', join(app, tarball), '-C', installed, '--strip-components=1'])
  for (const name of INSTALLED) symlinkSync(join(ui, 'node_modules', name), join(app, 'node_modules', name))

  cpSync(fixture, app, { recursive: true })
  writeFileSync(join(app, 'package.json'), JSON.stringify({ name: 'consumer', private: true, type: 'module' }))

  for (const resolution of RESOLUTIONS) {
    writeFileSync(
      join(app, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          ...resolution,
          target: 'ES2022',
          lib: ['ES2023', 'DOM', 'DOM.Iterable'],
          strict: true,
          exactOptionalPropertyTypes: true,
          skipLibCheck: false,
          verbatimModuleSyntax: true,
          noEmit: true,
          types: ['@perfect-design/ui/global'],
        },
        include: ['*.ts', '*.vue'],
      }),
    )
    const errors = typeErrors(app)
    if (errors.length) failed = true
    console.log(`consumer ${resolution.moduleResolution}: ${errors.length ? `FAILED\n${errors.join('\n')}` : 'ok'}`)
  }
} finally {
  rmSync(app, { recursive: true, force: true })
}
process.exit(failed ? 1 : 0)
