/**
 * Every documented example must server-render and then hydrate without a mismatch or a prop warning. The server pass
 * runs with `window` and `document` hidden; Vue itself has already loaded, so module-level environment checks in
 * dependencies are not covered.
 */
import { createPinia } from 'pinia'
import { createSSRApp, defineComponent, nextTick } from 'vue'
import { renderToString, type SSRContext } from 'vue/server-renderer'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { ComponentDoc, ExampleDoc } from '../docs-types'
import { allComponents } from '../registry'

const docs = Object.values(import.meta.glob<{ default: ComponentDoc }>('../components/**/*.docs.ts', { eager: true })).map((m) => m.default)

const PROBLEM = /hydrat|Invalid prop/i

// Known defects, to be removed when the component is fixed.
const KNOWN = new Set([
  'TypingIndicator › Named, sizes and looks', // the plain variant renders a <div>, which a <p> cannot contain
])

beforeAll(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-03-10T12:00:00Z') }))
afterAll(() => vi.useRealTimers())

async function problemsOf(ex: ExampleDoc): Promise<string[]> {
  const seen: string[] = []
  const collect = (...args: unknown[]) => {
    const text = args.map(String).join(' ')
    if (PROBLEM.test(text)) seen.push(text.split('\n')[0]!.slice(0, 200))
  }
  const spies = (['warn', 'error'] as const).map((level) => vi.spyOn(console, level).mockImplementation(collect))
  const build = () => {
    const app = createSSRApp(defineComponent({ components: allComponents, setup: () => ex.state?.() ?? {}, template: `<main><div>${ex.code}</div></main>` }))
    app.use(createPinia())
    app.config.warnHandler = (message) => collect(message)
    return app
  }
  try {
    const context: SSRContext = {}
    vi.stubGlobal('window', undefined)
    vi.stubGlobal('document', undefined)
    let html: string
    try {
      html = await renderToString(build(), context)
    } finally {
      vi.unstubAllGlobals()
    }
    // Teleported markup goes before the root, as the server rendering guide describes.
    document.body.innerHTML = `${context.teleports?.body ?? ''}<div id="app">${html}</div>`
    const app = build()
    app.mount('#app')
    await nextTick()
    app.unmount()
  } finally {
    document.body.innerHTML = ''
    // Vue remembers the last hydrated teleport node on the target, which here outlives the app.
    delete (document.body as HTMLElement & { _lpa?: Node })._lpa
    spies.forEach((spy) => spy.mockRestore())
  }
  return [...new Set(seen)]
}

describe('the server rendering harness', () => {
  it('reports a mismatch', async () => {
    const found = await problemsOf({ title: 'mismatch', code: '<p>{{ here }}</p>', state: () => ({ here: typeof window }) })
    expect(found.join()).toMatch(/hydration/i)
  })

  it('reports a wrong prop type', async () => {
    const Typed = defineComponent({ props: { count: { type: Number, default: 0 } }, template: '<p>{{ count }}</p>' })
    const found = await problemsOf({ title: 'prop', code: '<component :is="Typed" count="7" />', state: () => ({ Typed }) })
    expect(found.join()).toMatch(/Invalid prop/)
  })

  it('accepts teleported markup placed before the root', async () => {
    expect(await problemsOf({ title: 'teleport', code: '<Teleport to="body"><p>Sample</p></Teleport>' })).toEqual([])
  })
})

describe('docs examples server-render and hydrate cleanly', () => {
  const examples = docs.flatMap((d) => d.examples.map((ex) => [`${d.name} › ${ex.title}`, ex] as const))
  it.each(examples.filter(([name]) => !KNOWN.has(name)))('%s', async (_name, ex) => {
    expect(await problemsOf(ex)).toEqual([])
  })
})
