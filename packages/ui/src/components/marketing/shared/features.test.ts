import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import CookieConsent from '../CookieConsent/CookieConsent.vue'
import FaqList from '../FaqList/FaqList.vue'
import ImageGrid from '../ImageGrid/ImageGrid.vue'
import InstallTabs from '../InstallTabs/InstallTabs.vue'
import SiteHeader from '../SiteHeader/SiteHeader.vue'
import StatGrid from '../StatGrid/StatGrid.vue'

let wrappers: VueWrapper<any>[] = []
const track = <T extends VueWrapper<any>>(w: T): T => (wrappers.push(w), w)
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
  localStorage.clear()
})

describe('CookieConsent placement', () => {
  const banner = (props: Record<string, unknown>) => track(mount(CookieConsent, { props })).find('[data-slot="cookie-consent"]').classes()
  it('fixes the banner to the bottom only when asked', () => {
    expect(banner({ placement: 'bottom' })).toEqual(expect.arrayContaining(['fixed', 'inset-x-0', 'bottom-0', 'z-(--z-sticky)']))
    for (const props of [{}, { placement: 'static' }, { placement: 'nope' }, { variant: 'inline', placement: 'bottom' }]) expect(banner(props)).not.toContain('fixed')
  })
})

describe('item ids', () => {
  it('FaqList keeps a question open when its text changes', async () => {
    const w = track(mount(FaqList, { props: { items: [{ id: 'a', q: 'Old', a: 'x' }], defaultOpen: [0] } }))
    await w.setProps({ items: [{ id: 'a', q: 'New', a: 'x' }] })
    expect((w.find('details').element as HTMLDetailsElement).open).toBe(true)
  })
  it('FaqList tells repeated questions apart', () => {
    const w = track(mount(FaqList, { props: { items: [{ q: 'Same', a: '1' }, { q: 'Same', a: '2' }], defaultOpen: [1] } }))
    expect(w.findAll('details').map((d) => (d.element as HTMLDetailsElement).open)).toEqual([false, true])
  })
  it('ImageGrid reveals one of two images that share a src', async () => {
    const images = [
      { id: 'a', src: '/x.jpg', alt: 'A' },
      { id: 'b', src: '/x.jpg', alt: 'B' },
    ]
    const w = track(mount(ImageGrid, { props: { images, blurred: true, revealable: true, lightbox: false } }))
    await w.find('[data-slot="media-blur-toggle"]').trigger('click')
    expect(w.findAll('[data-slot="image-grid-item"]').map((i) => i.attributes('data-blurred'))).toEqual([undefined, ''])
  })
})

describe('InstallTabs storageKey', () => {
  const tabs = [
    { label: 'npm', code: 'npm i x' },
    { label: 'pnpm', code: 'pnpm add x' },
  ]
  const make = (props: Record<string, unknown> = {}) => track(mount(InstallTabs, { props: { tabs, ...props }, attachTo: document.body }))
  const selected = (w: VueWrapper<any>) => w.find('[role="tab"][aria-selected="true"]').text()

  it('saves the choice, and other blocks with the same key follow', async () => {
    const a = make({ storageKey: 'pm' })
    const b = make({ storageKey: 'pm', tabs: [...tabs].reverse() })
    const other = make({ storageKey: 'other' })
    await a.findAll('[role="tab"]')[1].trigger('click')
    expect(localStorage.getItem('pm')).toBe('pnpm')
    expect(selected(b)).toBe('pnpm')
    expect(selected(other)).toBe('npm')
  })
  it('starts on the saved tab and keeps v-model in step', async () => {
    localStorage.setItem('pm', 'pnpm')
    const w = make({ storageKey: 'pm', modelValue: 0 })
    await nextTick()
    expect(w.emitted('update:modelValue')).toEqual([[1]])
  })
  it('follows a change from another browser tab and ignores an unknown label', async () => {
    const w = make({ storageKey: 'pm' })
    window.dispatchEvent(new StorageEvent('storage', { key: 'pm', newValue: 'pnpm' }))
    window.dispatchEvent(new StorageEvent('storage', { key: 'pm', newValue: 'yarn' }))
    await nextTick()
    expect(selected(w)).toBe('pnpm')
  })
  it('stores nothing without a key', async () => {
    const w = make()
    await w.findAll('[role="tab"]')[1].trigger('click')
    expect(localStorage.length).toBe(0)
  })
})

describe('SiteHeader links slot', () => {
  it('can close the mobile menu', async () => {
    const w = track(mount(SiteHeader, { slots: { links: ({ close }: { close: () => void }) => h('button', { class: 'follow', onClick: close }, 'Docs') } }))
    await w.find('[data-slot="site-header-toggle"]').trigger('click')
    await w.find('[data-slot="site-header-mobile"] .follow').trigger('click')
    expect(w.find('[data-slot="site-header-mobile"]').exists()).toBe(false)
  })
})

describe('StatGrid item formatting', () => {
  it('formats by the item locale and options', () => {
    const w = track(
      mount(StatGrid, {
        props: {
          items: [
            { value: 1234.5, label: 'Price', locale: 'de-DE', formatOptions: { style: 'currency', currency: 'EUR' } },
            { value: 0.25, label: 'Share', formatOptions: { style: 'percent' } },
            { value: 1500, label: 'Calls', formatOptions: { notation: 'compact' } },
            { value: 2, label: 'Fixed', decimals: 2, formatOptions: { useGrouping: false } },
          ],
          locale: 'en-US',
        },
      }),
    )
    expect(w.findAll('[data-slot="stat-counter"]').map((n) => n.text().replace(/\s/g, ' '))).toEqual(['1.234,50 €', '25%', '1.5K', '2.00'])
  })
})
