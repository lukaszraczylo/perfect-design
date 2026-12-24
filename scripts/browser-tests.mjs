/**
 * Real-browser test suite: serves the built docs site and runs
 *   1. self tests (the checks must FAIL on a deliberately broken page, otherwise they prove nothing),
 *   2. behaviour tests (scripts/browser/behaviour.mjs: tooltip/popover/dialog/slider/combobox/toast/theme controls with real
 *      pointers, focus and layout; each test also runs against a sabotaged page and must fail there),
 *   3. the accessibility + responsiveness sweep (axe WCAG 2.2 AA, overflow, console warnings),
 *   4. the state check (controls toggle, state is visible, focus is visible; light and dark).
 * The sweep and the state check run side by side (own report file, own browser) to stay near three minutes.
 *   pnpm test:browser          (build first: pnpm --filter docs build)
 *   pnpm test:browser -- --only behaviour,classes          run some stages: behaviour, sweep, state, classes
 *   pnpm test:browser -- --only sweep --shard 1/3         check one third of the pages
 *   pnpm test:browser -- --only behaviour --engine webkit   run the behaviour tests in webkit or firefox
 *   PORT=4609 DIST=dist pnpm test:browser                  pick the port / the folder (relative to docs/) that is served
 * Needs Google Chrome (CHROME_PATH overrides the macOS default) and a fresh docs build.
 */
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const args = process.argv.slice(2)
const only = args.includes('--only') ? (args[args.indexOf('--only') + 1] ?? '').split(',') : []
const STAGES = ['behaviour', 'sweep', 'state', 'classes']
if (args.includes('--only') && !only.every((stage) => STAGES.includes(stage))) {
  console.error(`--only must be one of ${STAGES.join(', ')} (got "${only.join()}")`)
  process.exit(2)
}
const want = (stage) => !only.length || only.includes(stage)
const flag = (name) => (args.includes(name) ? [name, args[args.indexOf(name) + 1]] : [])
const port = process.env.PORT ?? '4399'
const base = `http://localhost:${port}`
const server = spawn('node', ['scripts/serve-dist.mjs', port, process.env.DIST ?? 'dist'], { cwd: 'docs', stdio: 'ignore' })
let serverExit = null
server.on('exit', (code) => (serverExit = code))
// Wait until our own server answers: a fixed sleep raced it, and a busy port let the run test another process.
for (let i = 0; ; i++) {
  if (serverExit !== null) {
    console.error(`the docs server exited with code ${serverExit} (is port ${port} in use, or is docs/dist missing?)`)
    process.exit(1)
  }
  const ok = await fetch(`${base}/sitemap.xml`).then((r) => r.ok, () => false)
  if (ok) break
  if (i > 75) {
    console.error(`the docs server did not answer on ${base} within 15 s`)
    server.kill()
    process.exit(1)
  }
  await new Promise((r) => setTimeout(r, 200))
}
const reportDir = mkdtempSync(join(tmpdir(), 'pd-browser-'))
const runSync = (label, script, rest = []) => {
  console.log(`\n=== ${label}`)
  return spawnSync('node', [script, ...rest], { stdio: 'inherit' }).status ?? 1
}
const runAsync = (label, script, rest = []) =>
  new Promise((resolve) => {
    let out = ''
    const p = spawn('node', [script, ...rest], { stdio: ['ignore', 'pipe', 'pipe'] })
    p.stdout.on('data', (d) => (out += d))
    p.stderr.on('data', (d) => (out += d))
    p.on('close', (code) => {
      console.log(`\n=== ${label}\n${out}`)
      resolve(code ?? 1)
    })
  })

let failed = 0
try {
  if (want('state')) {
    // The state check must notice a checked checkbox that looks identical to an unchecked one (the real dark-mode bug).
    const broken = spawnSync('node', ['scripts/state-check.mjs', base, '--routes', '/components/forms/checkbox', '--inject', '[role=checkbox]{background:#444!important;border-color:#444!important;color:#444!important;box-shadow:none!important}[role=checkbox] *{display:none!important}'], { encoding: 'utf8' })
    // A crash (no Chrome, bad route) also exits non-zero, so require the specific detection in the output.
    if (broken.status === 0 || !/nothing visible changed/.test(`${broken.stdout}${broken.stderr}`)) {
      console.log(`SELF TEST FAILED: state-check did not detect controls whose state is invisible (exit ${broken.status})`)
      failed++
    } else console.log('self test ok: state-check detects invisible state')
    // The forced-colors pass must not report a ring that is there: its screenshots once dropped the forced palette.
    const forced = spawnSync('node', ['scripts/state-check.mjs', base, '--routes', '/components/primitives/icon-button', '--forced-colors'], { encoding: 'utf8' })
    if (forced.status !== 0) {
      console.log(`SELF TEST FAILED: forced-colors state check reports a sound page (exit ${forced.status})\n${forced.stdout}${forced.stderr}`)
      failed++
    } else console.log('self test ok: state-check reads focus in forced colors')
  }
  if (want('classes')) {
    // The unstyled-class check must notice a class that has no CSS rule.
    const broken = spawnSync('node', ['scripts/unstyled-check.mjs', base, '--match', '/components/primitives/button', '--sabotage'], { encoding: 'utf8' })
    if (broken.status === 0 || !/pd-sabotage-unstyled/.test(`${broken.stdout}${broken.stderr}`)) {
      console.log(`SELF TEST FAILED: unstyled-check did not detect a class without CSS (exit ${broken.status})`)
      failed++
    } else console.log('self test ok: unstyled-check detects classes without CSS')
  }
  if (want('behaviour')) failed += runSync('behaviour tests (real pointers, focus, layout)', 'scripts/browser/behaviour.mjs', [base, ...flag('--engine')]) ? 1 : 0
  // Before the long stages, not beside them: every stage opens its own set of Chrome pages.
  if (want('classes')) failed += runSync('unstyled-class check', 'scripts/unstyled-check.mjs', [base]) ? 1 : 0
  const parallel = []
  if (want('sweep')) parallel.push(runAsync('accessibility and responsiveness sweep', 'scripts/a11y-sweep.mjs', [base, ...flag('--shard'), '--out', join(reportDir, 'a11y-sweep.json')]))
  if (want('state')) parallel.push(runAsync('state check', 'scripts/state-check.mjs', [base]))
  failed += (await Promise.all(parallel)).filter(Boolean).length
} finally {
  server.kill()
}
process.exit(failed ? 1 : 0)
