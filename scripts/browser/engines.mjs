/** The part of the puppeteer API that the behaviour suite uses, on top of Playwright, for Safari's and Firefox's engines. */
import * as playwright from 'playwright'

/** Playwright passes one argument to a page function; puppeteer passes many. */
const spread = (fn) => `(args) => (${fn})(...args)`
const run = (target, fn, args) => target.evaluate(new Function(`return ${spread(fn)}`)(), args)

// Safari on macOS skips buttons and links with Tab, and visits them with Option+Tab.
const tabKey = (key) => key.replace(/(^|\+)Tab$/, '$1Alt+Tab')

function adapt(page, altTab) {
  const extra = {
    evaluate: (fn, ...args) => run(page, fn, args),
    evaluateOnNewDocument: (fn, ...args) => page.addInitScript(new Function(`return ${spread(fn)}`)(), args),
    emulateMediaFeatures: (features) => {
      const of = (name) => features.find((f) => f.name === name)?.value
      return page.emulateMedia({ colorScheme: of('prefers-color-scheme'), reducedMotion: of('prefers-reduced-motion') })
    },
    setViewport: ({ width, height }) => page.setViewportSize({ width, height }),
    viewport: () => page.viewportSize(),
    waitForFunction: (fn, { timeout, polling } = {}, ...args) => page.waitForFunction(new Function(`return ${spread(fn)}`)(), args, { timeout, polling: polling === 'mutation' ? 'raf' : polling }),
    goto: (url, { waitUntil, ...options } = {}) => page.goto(url, { ...options, waitUntil: waitUntil?.startsWith('networkidle') ? 'networkidle' : waitUntil }),
    reload: ({ waitUntil, ...options } = {}) => page.reload({ ...options, waitUntil: waitUntil?.startsWith('networkidle') ? 'networkidle' : waitUntil }),
    waitForSelector: (selector, options) => page.waitForSelector(selector, { state: 'attached', ...options }),
    // As puppeteer: point at the centre of the first match, whatever lies on top of it.
    click: async (selector) => page.mouse.click(...(await centre(page, selector))),
    hover: async (selector) => page.mouse.move(...(await centre(page, selector))),
    mouse: new Proxy(page.mouse, {
      get: (mouse, key) => (key === 'wheel' ? ({ deltaX = 0, deltaY = 0 }) => mouse.wheel(deltaX, deltaY) : bound(mouse, key)),
    }),
    keyboard: new Proxy(page.keyboard, {
      get: (keyboard, key) => (key === 'press' && altTab ? (name, options) => keyboard.press(tabKey(name), options) : bound(keyboard, key)),
    }),
    /** Option+Tab leaves a dialog for the browser's own controls and comes back with the next press. */
    passesBrowserControls: altTab,
    createCDPSession: undefined,
  }
  return new Proxy(page, { get: (target, key) => (key in extra ? extra[key] : bound(target, key)) })
}
async function centre(page, selector) {
  const element = page.locator(selector).first()
  await element.evaluate((e) => {
    const { top, bottom } = e.getBoundingClientRect()
    if (top < 0 || bottom > innerHeight) e.scrollIntoView({ block: 'center' })
  })
  const { x, y, width, height } = await element.boundingBox()
  return [x + width / 2, y + height / 2]
}
const bound = (target, key) => (typeof target[key] === 'function' ? target[key].bind(target) : target[key])

export async function launchEngine(name) {
  if (!['webkit', 'firefox'].includes(name)) throw new Error(`unknown engine "${name}": use chrome, webkit or firefox`)
  const browser = await playwright[name].launch()
  return {
    close: () => browser.close(),
    createBrowserContext: async () => {
      const context = await browser.newContext()
      return { newPage: async () => adapt(await context.newPage(), name === 'webkit' && process.platform === 'darwin'), close: () => context.close() }
    },
  }
}
