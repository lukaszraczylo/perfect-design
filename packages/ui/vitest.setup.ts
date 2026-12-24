// Global test environment shims for jsdom. Components built on reka-ui need these.
class RO {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= RO as unknown as typeof ResizeObserver

class IO {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() { return [] }
}
globalThis.IntersectionObserver ??= IO as unknown as typeof IntersectionObserver

// jsdom answers media queries from its own 1024px window. Tests start from "no query matches" and mock what they need.
window.matchMedia = (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent: () => false,
  }) as MediaQueryList

Element.prototype.scrollIntoView ??= function () {}
// jsdom rejects a capture on a detached element and for a pointer it has not seen; synthetic events have neither.
Element.prototype.hasPointerCapture = () => false
Element.prototype.setPointerCapture = () => {}
Element.prototype.releasePointerCapture = () => {}
window.HTMLElement.prototype.scrollTo ??= () => {}

// Component unit tests mount partial trees on purpose (a DialogContent without a title, an icon button without a label).
// Contract enforcement is off by default here; the contract tests and the docs-example harnesses switch it on explicitly.
import { configureStrictMode } from './src/lib/contract'
import { filterKnownTestWarnings } from './src/lib/console-filter'
configureStrictMode('off')
filterKnownTestWarnings()

// Vue drops an event for a listener that was attached in the same millisecond, and a test can mount and click that fast.
// Two reads of the clock never return the same value here, so the order of the two always shows.
const systemNow = Date.now.bind(Date)
let lastNow = 0
Date.now = () => (lastNow = Math.max(systemNow(), lastNow + 0.001))
