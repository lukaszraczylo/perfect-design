/**
 * Accessibility + responsiveness sweep of the built docs site.
 *   node scripts/a11y-sweep.mjs [baseUrl] [--limit N] [--match substr | --routes /a,/b] [--style workbench] [--corner squircle] [--surface glass] [--rtl] [--shard 1/3] [--out file]
 *   --style applies a style pack (data-style) to every page, to audit a pack across the whole site.
 *   --corner and --surface do the same for data-corner and data-surface.
 * For every route × viewport × colour scheme: axe-core (WCAG 2.0/2.1/2.2 A+AA + best-practice) and a horizontal-overflow check.
 * --shard checks one part of the pages, so that several runners can share the work.
 * --rtl mirrors every page (dir=rtl) and also checks that SVG labels are not cut off and that the Left arrow moves
 * forward in horizontal tab lists.
 * Examples are forced live with ?eager so the live demos are audited, not just the page shell.
 * Writes the JSON report to --out (default reports/a11y-sweep.json; give concurrent runs different files) and prints a grouped summary. Exit code 1 if anything fails.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { createRequire } from 'node:module'
import puppeteer from 'puppeteer-core'
import { waitMounted } from './browser/lib.mjs'

const require = createRequire(import.meta.url)
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')
const args = process.argv.slice(2)
const base = args.find((a) => a.startsWith('http')) ?? 'http://localhost:4311'
const limit = Number(args[args.indexOf('--limit') + 1]) || Infinity
const stylePack = args.includes('--style') ? args[args.indexOf('--style') + 1] : 'quiet'
const corner = args.includes('--corner') ? args[args.indexOf('--corner') + 1] : 'round'
const surface = args.includes('--surface') ? args[args.indexOf('--surface') + 1] : 'solid'
const rtl = args.includes('--rtl')
const match = args.includes('--match') ? args[args.indexOf('--match') + 1] : ''
const only = args.includes('--routes') ? args[args.indexOf('--routes') + 1].split(',') : null
const [shard, shards] = (args.includes('--shard') ? args[args.indexOf('--shard') + 1] : '1/1').split('/').map(Number)
if (!(shard >= 1 && shard <= shards)) {
  console.error('--shard must look like 2/3')
  process.exit(2)
}
const reportFile = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'reports/a11y-sweep.json'
// The prerender writes sitemap.xml from the router's own lists, so the sweep audits exactly the pages that ship.
const sitemap = await fetch(new URL('/sitemap.xml', base)).then((r) => (r.ok ? r.text() : ''))
const routes = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname)
  .filter((r) => (only ? only.includes(r) : r.includes(match))).slice(0, limit).filter((_, i) => i % shards === shard - 1)

const VIEWPORTS = [{ name: 'phone-320', width: 320, height: 640, isMobile: true, hasTouch: true }, { name: 'tablet-768', width: 768, height: 1024 }, { name: 'desktop-1280', width: 1280, height: 800 }]
const SCHEMES = ['light', 'dark']

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--no-sandbox'] })
const results = []
const queue = []
for (const route of routes) for (const vp of VIEWPORTS) for (const scheme of SCHEMES) queue.push({ route, vp, scheme })

/** Runs in the page: SVG labels that reach outside their clipping <svg>. A FlowCanvas pans, so it clips on purpose. */
const clippedLabels = () =>
  [...document.querySelectorAll('[data-testid=example-preview] svg')]
    .filter((svg) => getComputedStyle(svg).overflow !== 'visible' && !svg.closest('[data-slot=flow-canvas]'))
    .flatMap((svg) => {
      const box = svg.getBoundingClientRect()
      return [...svg.querySelectorAll('text')]
        .filter((t) => { const r = t.getBoundingClientRect(); return r.width > 0 && (r.left < box.left - 1 || r.right > box.right + 1) })
        .map((t) => `SVG label cut off: "${t.textContent.trim().slice(0, 40)}"`)
    })
    .slice(0, 4)

/** In a mirrored tab list the next tab is on the left. */
async function arrowProblems(page) {
  const problems = []
  const lists = await page.$$('[data-testid=example-preview] [role=tablist]:not([aria-orientation=vertical])')
  for (const list of lists.slice(0, 3)) {
    const tabs = await list.$$('[role=tab]:not([disabled]):not([aria-disabled=true])')
    if (tabs.length < 2) continue
    // Start where the keyboard would: on the selected tab.
    const selected = await Promise.all(tabs.map((tab) => tab.evaluate((el) => el.getAttribute('aria-selected') === 'true')))
    const from = Math.max(0, selected.indexOf(true))
    await tabs[from].focus()
    await page.keyboard.press('ArrowLeft')
    await new Promise((r) => setTimeout(r, 80))
    if (!(await tabs[(from + 1) % tabs.length].evaluate((el) => el === document.activeElement))) problems.push('Left arrow does not move to the next tab: ' + (await tabs[from].evaluate((el) => el.textContent.trim().slice(0, 40))))
  }
  return problems
}

async function worker() {
  // Own context per worker: pages in one context share localStorage, so parallel light and dark runs would overwrite each other's theme.
  const context = await browser.createBrowserContext()
  const page = await context.newPage()
  const initIds = []
  const consoleErrors = []
  page.on('console', (m) => { if (['error', 'warn', 'warning'].includes(m.type())) consoleErrors.push(m.text()) })
  page.on('pageerror', (e) => consoleErrors.push(String(e)))
  while (queue.length) {
    const { route, vp, scheme } = queue.shift()
    consoleErrors.length = 0
    try {
      await page.setViewport({ width: vp.width, height: vp.height, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch, deviceScaleFactor: 1 })
      // Leave the previous page first: its theme store can persist its own mode while unloading, after the next page's init script ran.
      await page.goto('about:blank')
      while (initIds.length) await page.removeScriptToEvaluateOnNewDocument(initIds.pop())
      await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }])
      const init = await page.evaluateOnNewDocument((s, st, co, su) => { if (location.protocol.startsWith('http')) localStorage.setItem('pd-theme', JSON.stringify({ mode: s, accent: 'default', style: st, corner: co, surface: su })) }, scheme, stylePack, corner, surface)
      initIds.push(init.identifier)
      await page.goto(`${base}${route}${route.includes('?') ? '&' : '?'}eager`, { waitUntil: 'load', timeout: 30000 })
      await waitMounted(page)
      await new Promise((r) => setTimeout(r, 250))
      // Colour transitions (150ms) must not run while axe samples colours, or it measures half-way values.
      await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' })
      if (rtl) await page.evaluate(() => (document.documentElement.dir = 'rtl'))
      await new Promise((r) => setTimeout(r, 100))
      await page.evaluate(axeSource)
      const out = await page.evaluate(async () => {
        const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }, resultTypes: ['violations'] })
        const el = document.scrollingElement
        return {
          violations: r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, sample: v.nodes.slice(0, 3).map((n) => ({ target: n.target.join(' '), html: n.html.slice(0, 160), msg: (n.any[0] || n.all[0] || n.none[0] || {}).message })) })),
          overflowX: el.scrollWidth - el.clientWidth,
          wide: [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.right > window.innerWidth + 1 && getComputedStyle(e).position !== 'fixed' && !e.closest('[class*="overflow-x-auto"],[class*="overflow-auto"],[class*="overflow-hidden"],pre') }).slice(0, 4).map((e) => (e.tagName + '.' + (e.className?.toString().slice(0, 60) ?? ''))),
        }
      })
      const mirrored = rtl ? [...(await page.evaluate(clippedLabels)), ...(await arrowProblems(page))] : []
      results.push({ route, viewport: vp.name, scheme, ...out, rtl: mirrored, consoleErrors: [...consoleErrors] })
    } catch (e) {
      results.push({ route, viewport: vp.name, scheme, error: String(e).slice(0, 200), violations: [], overflowX: 0, wide: [], consoleErrors: [...consoleErrors] })
    }
  }
  await page.close()
  await context.close()
}
await Promise.all(Array.from({ length: 4 }, worker))
await browser.close()

mkdirSync(dirname(reportFile), { recursive: true })
writeFileSync(reportFile, JSON.stringify(results, null, 2))
const byRule = new Map()
let overflow = 0, errors = 0, consoleIssues = 0
const mirroredProblems = new Set()
for (const r of results) {
  if (r.error) errors++
  if (r.overflowX > 0) overflow++
  if (r.consoleErrors?.length) consoleIssues++
  for (const problem of r.rtl ?? []) mirroredProblems.add(`${r.route}: ${problem}`)
  for (const v of r.violations) {
    const e = byRule.get(v.id) ?? { help: v.help, impact: v.impact, pages: new Set(), combos: 0, sample: v.sample[0] }
    e.pages.add(r.route); e.combos++
    byRule.set(v.id, e)
  }
}
console.log(`\nChecked ${results.length} page×viewport×scheme combos over ${routes.length} routes.`)
console.log(`Navigation errors: ${errors} · horizontal overflow: ${overflow} · console errors/warnings: ${consoleIssues}`)
for (const [id, e] of [...byRule].sort((a, b) => b[1].combos - a[1].combos)) {
  console.log(`\n✗ ${id} [${e.impact}] ${e.help} — ${e.pages.size} pages, ${e.combos} combos\n    e.g. ${e.sample?.target} :: ${e.sample?.msg?.slice(0, 160)}`)
}
for (const problem of mirroredProblems) console.log(`✗ rtl ${problem}`)
if (!results.length) console.log('\n✗ no route was checked: the sitemap is missing or --match/--routes matched nothing')
process.exit(!results.length || mirroredProblems.size || byRule.size || overflow || errors || consoleIssues ? 1 : 0)
