/**
 * Real-browser behaviour check ("is it broken by definition?"). jsdom cannot see stylesheets, so a control can toggle
 * perfectly in unit tests and still render identical pixels in one theme. For every live example, in light AND dark:
 *   1. Toggle controls (checkbox, switch, radio, tab, pressed button, native checkbox/radio): the state attribute must
 *      change AND the control's rendered styles must change (state is visible).
 *   2. Focus: Tab-focusing an interactive element must produce a visible indicator (outline or ring).
 *   3. Disabled controls must not toggle.
 * With --forced-colors a third pass runs in forced-colors mode and compares screenshots: computed styles there still
 * report shadows and backgrounds that are never painted. It covers toggles, Tab focus and arrow-key highlight.
 *   node scripts/state-check.mjs [baseUrl] [--match /components/forms/] [--routes /a,/b] [--corner squircle] [--surface glass] [--forced-colors]
 */
import { readFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'
import { waitMounted } from './browser/lib.mjs'

const args = process.argv.slice(2)
const base = args.find((a) => a.startsWith('http')) ?? 'http://localhost:4311'
const match = args.includes('--match') ? args[args.indexOf('--match') + 1] : ''
// --inject <css>: extra CSS applied to every page. Used by the self test to prove the check fails when state is not visible.
const inject = args.includes('--inject') ? args[args.indexOf('--inject') + 1] : ''
const corner = args.includes('--corner') ? args[args.indexOf('--corner') + 1] : 'round'
const surface = args.includes('--surface') ? args[args.indexOf('--surface') + 1] : 'solid'
const forcedColors = args.includes('--forced-colors')
const only = args.includes('--routes') ? args[args.indexOf('--routes') + 1].split(',') : null
const nav = JSON.parse(readFileSync('docs/src/generated/nav.json', 'utf8'))
const routes = nav.map((c) => `/components/${c.group}/${c.slug}`).filter((r) => (only ? only.includes(r) : r.includes(match)))

if (!routes.length) {
  console.log('✗ no route was checked: --match/--routes matched nothing')
  process.exit(1)
}

// `aria-hidden` inputs only mirror a value for form submit; nobody can click them.
const TOGGLES = ['[role=checkbox]', '[role=switch]', '[role=radio]', '[role=tab]', '[role=menuitemcheckbox]', 'button[aria-pressed]', 'input[type=checkbox]:not([aria-hidden=true])', 'input[type=radio]:not([aria-hidden=true])'].join(',')
const FOCUS_SELECTOR = 'a[href],button,input:not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"]),[role=checkbox],[role=switch],[role=radio],[role=tab],[role=slider],[role=combobox],[role=menuitem]'
const STILL = '*, *::before, *::after { transition: none !important; animation: none !important; scroll-behavior: auto !important; }'
const MAX_TOGGLES = 4
const MAX_FOCUS = 8

/** Runs in the page: snapshot of everything that can show state, for an element and its subtree (plus pseudo-elements). */
const snapshotFn = () => {
  const PROPS = ['backgroundColor', 'color', 'borderTopColor', 'borderTopWidth', 'boxShadow', 'outlineStyle', 'outlineColor', 'opacity', 'transform', 'display', 'visibility', 'width', 'height', 'backgroundImage', 'fill', 'stroke', 'textDecorationLine', 'fontWeight']
  return (target) => {
    // Visually hidden native inputs (checkbox/radio cards) show their state on the enclosing label, so snapshot that.
    // A control whose state shows on its component root (`data-selected` ring on Chip) needs that root in the snapshot too.
    const r0 = target.getBoundingClientRect()
    const root = target.closest('[data-slot]')
    const els = [r0.width <= 2 || r0.height <= 2 ? target.closest('label') ?? target.parentElement ?? target : target]
    // `closest` can return the target itself (it may carry data-slot); walk to the component ROOT above it.
    const rootEl = root && root !== els[0] && !els[0].contains(root) ? root : root?.parentElement?.closest('[data-slot]')
    if (rootEl && !els[0].contains(rootEl) && rootEl !== els[0]) els.push(rootEl)
    const parts = []
    const nodes = [...new Set(els.flatMap((el) => [el, ...el.querySelectorAll('*')]))].slice(0, 60)
    for (const n of nodes) {
      const own = getComputedStyle(n)
      const rect = n.getBoundingClientRect()
      // Markup that CSS hides or collapses is not a visible change.
      if (own.display === 'none' || own.visibility === 'hidden' || (n !== els[0] && rect.width === 0 && rect.height === 0)) continue
      parts.push((n.localName === 'path' ? n.getAttribute('d') : '') + '@' + Math.round(rect.width) + 'x' + Math.round(rect.height))
      for (const pseudo of [null, '::before', '::after']) {
        const cs = getComputedStyle(n, pseudo)
        parts.push(PROPS.map((p) => cs[p]).join('|'))
      }
    }
    parts.push(`${Math.round(els[0].getBoundingClientRect().width)}x${Math.round(els[0].getBoundingClientRect().height)}`)
    return parts.join('\n')
  }
}

const stateOf = (el) =>
  JSON.stringify({
    checked: el.checked ?? null,
    ac: el.getAttribute('aria-checked'),
    ap: el.getAttribute('aria-pressed'),
    as: el.getAttribute('aria-selected'),
    ds: el.getAttribute('data-state'),
  })

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--no-sandbox'] })
const failures = []
let toggled = 0
let focused = 0
const queue = []
const SCHEMES = forcedColors ? ['light', 'dark', 'forced'] : ['light', 'dark']
for (const route of routes) for (const scheme of SCHEMES) queue.push({ route, scheme })

/** Pixels of an element with a margin around it, so an outline counts. */
async function pixels(page, handle) {
  // Page coordinates: the clip is measured from the document, not from the viewport.
  const box = await handle.evaluate((el) => {
    el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
    const r = el.getBoundingClientRect()
    return r.width && r.height ? { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } : null
  })
  if (!box) return null
  const pad = 6
  // Capturing beyond the viewport drops the forced palette for the rest of the page while the media query still matches.
  return page.screenshot({ encoding: 'base64', captureBeyondViewport: false, clip: { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad), width: box.width + pad * 2, height: box.height + pad * 2 } })
}

/** The element that shows the state: a visually hidden native input shows it on its label. */
const painted = async (handle) =>
  (await handle.evaluateHandle((el) => (el.getBoundingClientRect().width <= 2 ? el.closest('label') ?? el.parentElement : el))).asElement()

/** Forced-colors pass over one loaded page. */
async function checkForced(page, route) {
  const selector = `[data-testid=example-preview] :is(${TOGGLES})`
  const count = await page.$$eval(selector, (els) => els.length)
  let done = 0
  for (let i = 0; i < count && done < MAX_TOGGLES; i++) {
    const h = (await page.$$(selector))[i]
    if (!h) break
    const skip = await h.evaluate((el) => el.disabled || el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('data-disabled') || !el.getClientRects().length)
    if (skip) continue
    await h.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    const before = await h.evaluate(stateOf)
    const target = await painted(h)
    // Blurred and with the pointer away, so only the state itself can differ.
    const still = async () => {
      await page.mouse.move(0, 0)
      await page.evaluate(() => document.activeElement?.blur())
      return pixels(page, target)
    }
    const was = await still()
    await h.click({ delay: 10 }).catch(() => {})
    await new Promise((r) => setTimeout(r, 120))
    const after = await h.evaluate(stateOf).catch(() => null)
    if (after === null || after === before) continue
    done++
    toggled++
    if ((await still()) === was) failures.push(`${route} [forced] toggle#${i}: state changed (${before} to ${after}) but nothing visible changed`)
  }

  const FOCUSABLE = `[data-testid=example-preview] :is(${FOCUS_SELECTOR})`
  const total = await page.$$eval(FOCUSABLE, (els) => els.length)
  await page.keyboard.press('Tab')
  const step = Math.max(1, Math.floor(total / MAX_FOCUS))
  for (let i = 0; i < total; i += step) {
    const h = (await page.$$(FOCUSABLE))[i]
    const usable = h && (await h.evaluate((el) => !el.disabled && el.getAttribute('aria-disabled') !== 'true' && !el.closest('[aria-hidden="true"]') && !!(el.offsetWidth || el.offsetHeight)))
    if (!usable) continue
    await h.evaluate((el) => (el.scrollIntoView({ block: 'center' }), el.blur()))
    const target = await painted(h)
    const blurred = await pixels(page, target)
    await h.evaluate((el) => el.focus())
    if (!(await h.evaluate((el) => el.matches(':focus-visible')))) continue
    focused++
    if ((await pixels(page, target)) === blurred) failures.push(`${route} [forced] no visible focus indicator on ${await h.evaluate((el) => el.getAttribute('data-slot') ?? el.localName)}`)
  }

  // Menus and listboxes highlight with the arrow keys instead of moving a focus ring.
  const triggers = await page.$$('[data-testid=example-preview] :is([aria-haspopup=menu],[aria-haspopup=listbox],[role=combobox])')
  for (const trigger of triggers.slice(0, 2)) {
    await trigger.evaluate((el) => (el.scrollIntoView({ block: 'center' }), el.focus()))
    await page.keyboard.press('ArrowDown')
    await new Promise((r) => setTimeout(r, 200))
    const items = await page.$$('[role=menu] [role^=menuitem], [role=listbox] [role=option]')
    if (items.length > 1) {
      const first = await pixels(page, items[0])
      await page.keyboard.press('Home')
      await new Promise((r) => setTimeout(r, 60))
      const onFirst = await pixels(page, items[0])
      await page.keyboard.press('ArrowDown')
      await new Promise((r) => setTimeout(r, 60))
      const offFirst = await pixels(page, items[0])
      focused++
      if (onFirst && onFirst === offFirst && first === offFirst) failures.push(`${route} [forced] keyboard highlight is invisible in an open ${await items[0].evaluate((el) => el.getAttribute('role'))} list`)
    }
    await page.keyboard.press('Escape')
    await new Promise((r) => setTimeout(r, 200))
  }
}

async function worker() {
  // Own context per worker: pages in one context share localStorage, so parallel light and dark runs would overwrite each other's theme.
  const context = await browser.createBrowserContext()
  const page = await context.newPage()
  const initIds = []
  await page.setViewport({ width: 1280, height: 900 })
  while (queue.length) {
    const { route, scheme } = queue.shift()
    try {
      // Leave the previous page first: its theme store can persist its own mode while unloading, after the next page's init script ran.
      await page.goto('about:blank')
      while (initIds.length) await page.removeScriptToEvaluateOnNewDocument(initIds.pop())
      const colorScheme = scheme === 'forced' ? 'light' : scheme
      await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: colorScheme }])
      const init = await page.evaluateOnNewDocument((s, co, su) => { if (location.protocol.startsWith('http')) localStorage.setItem('pd-theme', JSON.stringify({ mode: s, accent: 'default', corner: co, surface: su })) }, colorScheme, corner, surface)
      initIds.push(init.identifier)
      await page.goto(`${base}${route}?eager`, { waitUntil: 'load', timeout: 30000 })
      await waitMounted(page)
      await page.addStyleTag({ content: STILL + inject })
      await page.evaluate(`window.__snap = (${snapshotFn.toString()})(); window.__state = ${stateOf.toString()}`)
      if (scheme === 'forced') {
        // Puppeteer's own media emulation refuses forced-colors.
        const session = await page.createCDPSession()
        await session.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }, { name: 'prefers-color-scheme', value: colorScheme }] })
        await checkForced(page, route)
        await session.detach()
        continue
      }
      let dark = await page.evaluate(() => document.documentElement.classList.contains('dark'))
      if (dark !== (scheme === 'dark')) {
        // Hydration of heavy pages can take seconds on a loaded machine: wait for the theme store to apply the class.
        await page.waitForFunction((want) => document.documentElement.classList.contains('dark') === want, { timeout: 25000 }, scheme === 'dark').catch(() => {})
        dark = await page.evaluate(() => document.documentElement.classList.contains('dark'))
      }
      if (dark !== (scheme === 'dark') && (await page.evaluate((want) => !localStorage.getItem('pd-theme')?.includes(`"mode":"${want}"`), scheme))) {
        // The seeded mode was overwritten by another document of this context after the init script ran (the unload race
        // above), so the page never saw the scheme under test. Seed it again and reload once before judging.
        await page.evaluate(([want, co, su]) => localStorage.setItem('pd-theme', JSON.stringify({ mode: want, accent: 'default', corner: co, surface: su })), [scheme, corner, surface])
        await page.reload({ waitUntil: 'networkidle0', timeout: 30000 })
        await page.waitForFunction((want) => document.documentElement.classList.contains('dark') === want, { timeout: 25000 }, scheme === 'dark').catch(() => {})
        await page.addStyleTag({ content: STILL + inject })
        await page.evaluate(`window.__snap = (${snapshotFn.toString()})(); window.__state = ${stateOf.toString()}`)
        dark = await page.evaluate(() => document.documentElement.classList.contains('dark'))
      }
      if (dark !== (scheme === 'dark')) failures.push(`${route} [${scheme}] theme did not apply (html.dark=${dark}, stored=${await page.evaluate(() => localStorage.getItem('pd-theme'))}, scheme=${await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches)})`)

      // 1. toggles
      const count = await page.$$eval(`[data-testid=example-preview] :is(${TOGGLES})`, (els) => els.length)
      let done = 0
      for (let i = 0; i < count && done < MAX_TOGGLES; i++) {
        const handles = await page.$$(`[data-testid=example-preview] :is(${TOGGLES})`)
        const h = handles[i]
        if (!h) break
        const info = await h.evaluate((el) => ({ disabled: el.disabled || el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('data-disabled'), role: el.getAttribute('role') || el.tagName.toLowerCase(), visible: !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length) }))
        if (!info.visible) continue
        const before = await h.evaluate((el) => ({ s: window.__state(el), snap: window.__snap(el) }))
        // an already-active tab/radio cannot toggle by click: skip those
        if (['tab', 'radio'].includes(info.role) && /"(ac|as|ds)":"(true|checked|active|on)"/.test(before.s)) continue
        await h.click({ delay: 10 }).catch(() => {})
        await new Promise((r) => setTimeout(r, 120))
        // A busy machine can need longer than the pause above. A control that never changes still fails.
        if (!info.disabled) await page.waitForFunction((el, old) => window.__state(el) !== old, { timeout: 2000 }, h, before.s).catch(() => {})
        const after = await h.evaluate((el) => ({ s: window.__state(el), snap: window.__snap(el) })).catch(() => null)
        if (!after) continue // element re-rendered away
        done++
        toggled++
        const id = `${route} [${scheme}] ${info.role}#${i}`
        if (info.disabled) {
          if (before.s !== after.s) failures.push(`${id}: disabled control changed state on click`)
          continue
        }
        if (before.s === after.s) failures.push(`${id}: click did not change state (${before.s})`)
        else if (before.snap === after.snap) failures.push(`${id}: state changed (${before.s} to ${after.s}) but nothing visible changed`)
      }

      // 2. focus indicator: after one Tab (keyboard modality) focus each interactive element and compare against blurred
      const FOCUSABLE = FOCUS_SELECTOR
      const n = await page.$$eval(`[data-testid=example-preview] :is(${FOCUSABLE})`, (els) => els.length)
      await page.keyboard.press('Tab')
      const step = Math.max(1, Math.floor(n / MAX_FOCUS))
      for (let i = 0; i < n; i += step) {
        const res = await page.evaluate((sel, idx) => {
          const el = [...document.querySelectorAll(`[data-testid=example-preview] :is(${sel})`)][idx]
          if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true' || el.closest('[aria-hidden="true"]') || !(el.offsetWidth || el.offsetHeight)) return null
          const target = el.matches('input') && el.getBoundingClientRect().width <= 2 ? el.closest('label') ?? el.parentElement : el
          const read = (n) => { const cs = getComputedStyle(n); return { out: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.outlineColor), shadow: cs.boxShadow, bg: cs.backgroundColor, border: cs.borderTopColor, td: cs.textDecorationLine } }
          // The indicator may sit on the control or, for wrapped fields (`focus-within` ring), on one of its three nearest ancestors.
          const chain = [target]
          for (let p = target.parentElement, k = 0; p && k < 3; p = p.parentElement, k++) chain.push(p)
          el.blur()
          const bs = chain.map(read)
          el.focus()
          const fs = chain.map(read)
          const b = bs[0]
          let f = fs[0]
          const ancestor = chain.findIndex((_, i) => fs[i].out || fs[i].shadow !== bs[i].shadow || fs[i].border !== bs[i].border)
          if (!f.out && f.shadow === b.shadow && f.bg === b.bg && f.border === b.border && f.td === b.td && ancestor > 0) f = { ...f, out: true }
          const fv = el.matches(':focus-visible')
          const tag = el.tagName.toLowerCase() + (el.getAttribute('data-slot') ? `[${el.getAttribute('data-slot')}]` : '')
          return { b, f, fv, tag }
        }, FOCUSABLE, i)
        if (!res) continue
        focused++
        const changed = res.f.out || res.f.shadow !== res.b.shadow || res.f.bg !== res.b.bg || res.f.border !== res.b.border || res.f.td !== res.b.td
        if (!changed && res.fv) failures.push(`${route} [${scheme}] no visible focus indicator on ${res.tag}`)
      }
    } catch (e) {
      failures.push(`${route} [${scheme}] check crashed: ${String(e).slice(0, 120)}`)
    }
  }
  await page.close()
  await context.close()
}
await Promise.all(Array.from({ length: 3 }, worker))
await browser.close()

console.log(`Checked ${routes.length} routes x ${SCHEMES.length} themes. Toggled ${toggled} controls, tested focus on ${focused} elements.`)
const unique = [...new Set(failures)]
if (unique.length) {
  console.log(`\n${unique.length} problem(s):`)
  for (const f of unique) console.log(' - ' + f)
  process.exit(1)
}
console.log('No problems found.')
