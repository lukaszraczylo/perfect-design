import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, onErrorCaptured } from 'vue'
import { configureStrictMode } from '../../../lib/contract'
import { THEME_STYLES } from '../../../stores/theme'
import StyleScope from './StyleScope.vue'
import Dialog from '../../overlays/Dialog/Dialog.vue'
import DialogContent from '../../overlays/Dialog/DialogContent.vue'
import DialogTitle from '../../overlays/Dialog/DialogTitle.vue'
import Tour from '../../overlays/Tour/Tour.vue'
import Lightbox from '../../marketing/Lightbox/Lightbox.vue'
import MobileNav from '../../navigation/MobileNav/MobileNav.vue'
import { renderToString } from 'vue/server-renderer'
import { createSSRApp, nextTick } from 'vue'

const captured = (looks: string[]) => {
  const errors: Error[] = []
  mount(
    defineComponent({
      setup() {
        onErrorCaptured((e) => {
          errors.push(e as Error)
          return false
        })
        return () => looks.map((look) => h(StyleScope, { look: look as never }))
      },
    }),
  )
  return errors
}

beforeEach(() => configureStrictMode('off'))
afterEach(() => configureStrictMode('off'))

describe('StyleScope', () => {
  describe('good path', () => {
    it.each(THEME_STYLES)('look="%s" sets data-style and data-slot', (look) => {
      const w = mount(StyleScope, { props: { look }, slots: { default: 'Inside' } })
      expect(w.attributes('data-style')).toBe(look)
      expect(w.attributes('data-slot')).toBe('style-scope')
      expect(w.text()).toBe('Inside')
    })
    it('paints the page colours so the pack reads on any parent', () => {
      expect(mount(StyleScope, { props: { look: 'raw' } }).classes()).toEqual(expect.arrayContaining(['bg-background', 'text-foreground']))
    })
  })

  describe('customisation', () => {
    it('class wins over internal classes', () => {
      const w = mount(StyleScope, { props: { look: 'raw', class: 'bg-card p-4' } })
      expect(w.classes()).toContain('bg-card')
      expect(w.classes()).not.toContain('bg-background')
    })
    it('renders as another element and forwards attributes', () => {
      const w = mount(StyleScope, { props: { look: 'terminal', as: 'section' }, attrs: { id: 'x', 'aria-label': 'Console' } })
      expect(w.element.tagName).toBe('SECTION')
      expect(w.attributes('id')).toBe('x')
      expect(w.attributes('aria-label')).toBe('Console')
    })
  })

  describe('bad path', () => {
    it('an unknown look renders no data-style (no stray attribute), never a crash', () => {
      const w = mount(StyleScope, { props: { look: 'neon' as never } })
      expect(w.attributes('data-style')).toBeUndefined()
    })
    it('throws a ContractError in strict mode for an unknown look', async () => {
      configureStrictMode('throw')
      const errors = captured(['neon'])
      await new Promise((r) => setTimeout(r, 0))
      expect(errors[0]?.name).toBe('ContractError')
      expect(errors[0].message).toContain('StyleScope: requires `look`')
    })
    it('no ContractError for every known look', async () => {
      configureStrictMode('throw')
      const errors = captured([...THEME_STYLES])
      await new Promise((r) => setTimeout(r, 0))
      expect(errors).toEqual([])
    })
  })

  describe('edge cases', () => {
    it('nested scopes keep their own look', () => {
      const w = mount(StyleScope, { props: { look: 'workbench' }, slots: { default: '<div data-slot="style-scope" data-style="quiet" />' } })
      expect(w.attributes('data-style')).toBe('workbench')
      expect(w.find('[data-style="quiet"]').exists()).toBe(true)
    })
    it('empty slot renders an empty element', () => {
      expect(mount(StyleScope, { props: { look: 'raw' } }).text()).toBe('')
    })
  })
})

const settle = async () => {
  await new Promise((r) => setTimeout(r))
  await nextTick()
}
const portals = () => [...document.querySelectorAll<HTMLElement>('[data-slot="style-scope-portal"]')]
const dialog = () => h(Dialog, { open: true }, () => h(DialogContent, { 'aria-describedby': undefined }, () => h(DialogTitle, () => 'Title')))
const scoped = (attrs: Record<string, unknown>, content: () => unknown) =>
  mount(defineComponent({ setup: () => () => h(StyleScope, { look: 'raw', ...attrs }, content as never) }), { attachTo: document.body })

describe('StyleScope portal', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('by default sends overlays to body and creates no container', async () => {
    const w = scoped({}, dialog)
    await settle()
    expect(portals()).toHaveLength(0)
    expect(document.querySelector('[data-slot="dialog-content"]')!.closest('[data-style]')).toBeNull()
    w.unmount()
  })

  it('keeps the look of the region on portalled content', async () => {
    const w = scoped({ portal: true, class: 'dark', 'data-theme': 'emerald', 'data-palette': 'graphite', 'data-font': 'serif', 'data-corner': 'squircle', 'data-surface': 'glass', 'data-code-theme': 'midnight' }, dialog)
    await settle()
    const box = document.querySelector('[data-slot="dialog-content"]')!.parentElement!.closest<HTMLElement>('[data-slot="style-scope-portal"]')!
    expect(box.parentElement).toBe(document.body)
    expect([...box.classList]).toEqual(['contents', 'text-foreground', 'dark'])
    expect(box.dataset).toMatchObject({ style: 'raw', theme: 'emerald', palette: 'graphite', font: 'serif', corner: 'squircle', surface: 'glass', codeTheme: 'midnight' })
    w.unmount()
    await settle()
    expect(portals()).toHaveLength(0)
    expect(document.querySelector('[data-slot="dialog-content"]')).toBeNull()
  })

  it('follows later changes of the region', async () => {
    const w = mount(StyleScope, { props: { look: 'raw', portal: true }, attachTo: document.body })
    await settle()
    const scope = () => document.querySelector('[data-slot="style-scope"]')!
    scope().setAttribute('data-theme', 'rose')
    await w.setProps({ look: 'terminal', class: 'dark' })
    await settle()
    expect(portals()[0].dataset.style).toBe('terminal')
    expect(portals()[0].dataset.theme).toBe('rose')
    expect(portals()[0].classList.contains('dark')).toBe(true)
    scope().removeAttribute('data-theme')
    await settle()
    expect(portals()[0].hasAttribute('data-theme')).toBe(false)
    await w.setProps({ portal: false })
    await settle()
    expect(portals()).toHaveLength(0)
    w.unmount()
  })

  it('nests a scope inside the outer container, so outer attributes still apply', async () => {
    const w = scoped({ portal: true, 'data-theme': 'emerald' }, () => h(StyleScope, { look: 'editorial', portal: true }, dialog))
    await settle()
    const [outer, inner] = portals()
    expect(inner.parentElement).toBe(outer)
    expect(document.querySelector('[data-slot="dialog-content"]')!.closest('[data-style]')).toBe(inner)
    w.unmount()
    await settle()
    expect(portals()).toHaveLength(0)
  })

  it('takes the Tour, Lightbox and MobileNav teleports too', async () => {
    const w = scoped({ portal: true }, () => [
      h(Tour, { open: true, steps: [{ target: null, title: 'Step' }] }),
      h(Lightbox, { open: true, images: [{ src: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', alt: 'Sample' }] }),
      h(MobileNav, { open: true, label: 'Menu', variant: 'sheet', teleport: true }),
    ])
    await settle()
    for (const slot of ['tour', 'lightbox', 'mobile-nav']) {
      expect(document.querySelector(`[data-slot="${slot}"]`)?.closest('[data-slot="style-scope-portal"]'), slot).toBe(portals()[0])
    }
    w.unmount()
  })

  it('server renders without a container', async () => {
    const html = await renderToString(createSSRApp({ render: () => h(StyleScope, { look: 'raw', portal: true }, () => 'Inside') }))
    expect(html).toContain('data-style="raw"')
    expect(html).not.toContain('style-scope-portal')
    expect(portals()).toHaveLength(0)
  })
})
