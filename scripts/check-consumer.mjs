// Installs the packed tarball in a throwaway app, type-checks it under both module resolutions consumers use, and builds
// it with Vite and every CSS export. Needs a built library (pnpm --filter @perfect-design/ui build).
//   node scripts/check-consumer.mjs                  peers from the workspace, no network
//   node scripts/check-consumer.mjs --peers min      install the oldest versions the package allows
//   node scripts/check-consumer.mjs --peers latest   install the newest versions
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ui = join(root, 'packages/ui')
const fixture = join(root, 'scripts/fixtures/consumer')
// Only what a consumer installs: a type that reaches for anything else must fail here.
const INSTALLED = ['vue', 'pinia', 'reka-ui', 'tailwind-merge', 'tailwindcss']
const peers = process.argv.includes('--peers') ? process.argv[process.argv.indexOf('--peers') + 1] : 'workspace'
if (!['workspace', 'min', 'latest'].includes(peers)) {
  console.error(`--peers must be workspace, min or latest (got "${peers}")`)
  process.exit(2)
}
const RESOLUTIONS = [
  { moduleResolution: 'bundler', module: 'ESNext' },
  { moduleResolution: 'nodenext', module: 'nodenext' },
]

// A dependency's own declaration bugs (located in the store, not in our tarball) are not ours to gate on.
const isThirdParty = (line) => /^\S*node_modules\/\.pnpm\/(?!@perfect-design)\S*\(\d+,\d+\): error /.test(line)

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

/** The oldest version each dependency range allows, read from the package so it cannot drift. */
function versionsToInstall() {
  const manifest = JSON.parse(readFileSync(join(ui, 'package.json'), 'utf8'))
  const ranges = { ...manifest.peerDependencies, ...manifest.dependencies }
  return Object.fromEntries(
    INSTALLED.map((name) => [name, peers === 'latest' ? 'latest' : ranges[name].match(/\d+\.\d+\.\d+/)[0]]),
  )
}

function install(app) {
  execFileSync('pnpm', ['pack', '--pack-destination', app], { cwd: ui, stdio: 'pipe' })
  const tarball = readdirSync(app).find((name) => name.endsWith('.tgz'))
  const manifest = { name: 'consumer', private: true, type: 'module' }
  if (peers === 'workspace') {
    const installed = join(app, 'node_modules/@perfect-design/ui')
    mkdirSync(installed, { recursive: true })
    execFileSync('tar', ['-xzf', join(app, tarball), '-C', installed, '--strip-components=1'])
    for (const name of INSTALLED) symlinkSync(join(ui, 'node_modules', name), join(app, 'node_modules', name))
    writeFileSync(join(app, 'package.json'), JSON.stringify(manifest))
    return
  }
  const versions = versionsToInstall()
  manifest.dependencies = { ...versions, '@perfect-design/ui': `file:./${tarball}` }
  // The override also holds the library's own copy of a dependency at the version under test.
  manifest.pnpm = { overrides: versions }
  writeFileSync(join(app, 'package.json'), JSON.stringify(manifest))
  execFileSync('pnpm', ['install', '--ignore-scripts', '--no-frozen-lockfile'], { cwd: app, stdio: 'inherit' })
}

/** One `@import` per CSS export, with a `*` export expanded to the files in the tarball. */
function stylesheet(app) {
  const installed = join(app, 'node_modules/@perfect-design/ui')
  const { exports } = JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8'))
  const sheets = Object.entries(exports)
    .filter(([key]) => key.endsWith('.css'))
    .flatMap(([key, file]) =>
      key.includes('*')
        ? readdirSync(dirname(join(installed, file))).filter((name) => name.endsWith('.css')).map((name) => key.replace('*.css', name))
        : [key],
    )
  return [
    '@import "tailwindcss";',
    ...sheets.map((key) => `@import "@perfect-design/ui/${key.slice(2)}";`),
    '@source "./node_modules/@perfect-design/ui/dist";',
  ].join('\n')
}

async function bundle(app) {
  // The workspace's own build tools: what is under test is the package and its peers.
  const from = (path) => import(pathToFileURL(join(ui, 'node_modules', path)).href)
  const [{ build }, vue, tailwind] = await Promise.all([
    from('vite/dist/node/index.js'),
    from('@vitejs/plugin-vue/dist/index.mjs'),
    from('@tailwindcss/vite/dist/index.mjs'),
  ])
  await build({ root: app, configFile: false, logLevel: 'error', plugins: [vue.default(), tailwind.default()] })
}

const app = mkdtempSync(join(tmpdir(), 'pd-consumer-'))
let failed = false
try {
  install(app)
  cpSync(fixture, app, { recursive: true })
  writeFileSync(join(app, 'styles.css'), stylesheet(app))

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

  try {
    await bundle(app)
    console.log('consumer build: ok')
  } catch (error) {
    failed = true
    console.error(`consumer build: FAILED\n${error.message}`)
  }
} finally {
  rmSync(app, { recursive: true, force: true })
}
process.exit(failed ? 1 : 0)
