import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, reactive, ref } from 'vue'
import { configureStrictMode } from '../../../lib/contract'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import Dialog from '../../overlays/Dialog/Dialog.vue'
import DialogContent from '../../overlays/Dialog/DialogContent.vue'
import DialogTitle from '../../overlays/Dialog/DialogTitle.vue'
import BlogCard from '../BlogCard/BlogCard.vue'
import { formatIsoDate } from '../BlogCard/date'
import BlogGrid from '../BlogGrid/BlogGrid.vue'
import ContactLink from '../ContactLink/ContactLink.vue'
import ContactSection from '../ContactSection/ContactSection.vue'
import CookieConsent from '../CookieConsent/CookieConsent.vue'
import CtaBand from '../CtaBand/CtaBand.vue'
import FaqList from '../FaqList/FaqList.vue'
import FeatureCard from '../FeatureCard/FeatureCard.vue'
import FeatureGrid from '../FeatureGrid/FeatureGrid.vue'
import Hero from '../Hero/Hero.vue'
import ImageGrid from '../ImageGrid/ImageGrid.vue'
import Lightbox from '../Lightbox/Lightbox.vue'
import LogoCloud from '../LogoCloud/LogoCloud.vue'
import Marquee from '../Marquee/Marquee.vue'
import NumberedSteps from '../NumberedSteps/NumberedSteps.vue'
import RateCard from '../RateCard/RateCard.vue'
import ScrollProgress from '../ScrollProgress/ScrollProgress.vue'
import SectionReveal from '../SectionReveal/SectionReveal.vue'
import SiteFooter from '../SiteFooter/SiteFooter.vue'
import SiteHeader from '../SiteHeader/SiteHeader.vue'
import { trackStickyOffset } from '../SiteHeader/sticky-offset'
import SocialLinks from '../SocialLinks/SocialLinks.vue'
import StatCounter from '../StatCounter/StatCounter.vue'
import StatGrid from '../StatGrid/StatGrid.vue'
import TeamMemberCard from '../TeamGrid/TeamMemberCard.vue'
import Testimonial from '../Testimonial/Testimonial.vue'
import TestimonialSlider from '../TestimonialSlider/TestimonialSlider.vue'
import TieredPricing from '../TieredPricing/TieredPricing.vue'
import { normalizeTiers, tierTotal, type PricingTier } from '../TieredPricing/tiers'
import { faCheck } from '../../../lib/icons'

let wrappers: VueWrapper<any>[] = []
const track = <T extends VueWrapper<any>>(w: T): T => (wrappers.push(w), w)
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  wrappers = []
  document.body.innerHTML = ''
  document.body.removeAttribute('style')
  configureStrictMode('off')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
const q = <T extends HTMLElement = HTMLElement>(s: string) => document.body.querySelector<T>(s)
const settle = async () => {
  await nextTick()
  await flushPromises()
  await new Promise((r) => setTimeout(r, 0))
}
const provide = (component: any, props: Record<string, unknown>, config: Record<string, unknown>) =>
  track(mount({ render: () => h(ConfigProvider, config, () => h(component, props)) }, { attachTo: document.body }))
const images = [
  { src: '/1.jpg', alt: 'One' },
  { src: '/2.jpg', alt: 'Two' },
]

describe('Lightbox inside a Dialog', () => {
  it('stays clickable, takes focus, and using it leaves the dialog open', async () => {
    const dialogOpen = ref(true)
    const open = ref(false)
    track(
      mount(
        defineComponent(() => () =>
          h(Dialog, { open: dialogOpen.value, 'onUpdate:open': (v: boolean) => (dialogOpen.value = v) }, () =>
            h(DialogContent, null, () => [
              h(DialogTitle, () => 'Gallery'),
              h(Lightbox, { images, open: open.value, 'onUpdate:open': (v: boolean) => (open.value = v) }),
            ]),
          ),
        ),
        { attachTo: document.body },
      ),
    )
    await settle()
    open.value = true
    await settle()
    const viewer = q('[data-slot="lightbox"]')!
    expect(viewer.style.pointerEvents).toBe('auto')
    expect(document.activeElement).toBe(q('[data-slot="lightbox-close"]'))
    const next = q('[data-slot="lightbox-next"]')!
    next.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }))
    next.click()
    await settle()
    expect(dialogOpen.value).toBe(true)
    expect(open.value).toBe(true)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await settle()
    expect(open.value).toBe(false)
    expect(dialogOpen.value).toBe(true)
  })
})

describe('reveal and failure state follows the image, not the index', () => {
  it('ImageGrid: a reveal does not carry over to another image', async () => {
    const w = track(mount(ImageGrid, { props: { images, blurred: true, revealable: true, lightbox: false }, attachTo: document.body }))
    await w.find('[data-slot="media-blur-toggle"]').trigger('click')
    expect(w.findAll('[data-slot="image-grid-item"]')[0].attributes('data-blurred')).toBeUndefined()
    await w.setProps({ images: [{ src: '/9.jpg', alt: 'Nine' }] })
    expect(w.find('[data-slot="image-grid-item"]').attributes('data-blurred')).toBe('')
    await w.setProps({ images })
    expect(w.find('[data-slot="image-grid-item"]').attributes('data-blurred')).toBe('')
  })
  it('ImageGrid: a failed image does not hide a later one at the same index', async () => {
    const w = track(mount(ImageGrid, { props: { images, lightbox: false } }))
    await w.find('img').trigger('error')
    await w.setProps({ images: [{ src: '/9.jpg', alt: 'Nine' }] })
    expect(w.find('img').attributes('src')).toBe('/9.jpg')
  })
  it('Lightbox: a new image at the same index is tried again', async () => {
    const w = track(mount(Lightbox, { props: { images, open: true }, attachTo: document.body }))
    await settle()
    q('[data-slot="lightbox-image"]')!.dispatchEvent(new Event('error'))
    await settle()
    await w.setProps({ images: [{ src: '/9.jpg', alt: 'Nine' }] })
    expect(q('[data-slot="lightbox-image"]')!.getAttribute('src')).toBe('/9.jpg')
  })
  it('Lightbox: revealing one image does not reveal the next', async () => {
    track(mount(Lightbox, { props: { images, open: true, defaultBlurred: true, revealable: true }, attachTo: document.body }))
    await settle()
    q('[data-slot="media-blur-toggle"]')!.click()
    await settle()
    expect(q('[data-slot="lightbox"]')!.hasAttribute('data-blurred')).toBe(false)
    q('[data-slot="lightbox-next"]')!.click()
    await settle()
    expect(q('[data-slot="lightbox-image"]')!.className).toContain('blur-md')
  })
  it('NumberedSteps: a broken image does not hide a new one', async () => {
    const w = track(mount(NumberedSteps, { props: { variant: 'with-media', steps: [{ title: 'A', media: '/a.png' }] } }))
    await w.find('img').trigger('error')
    await w.setProps({ steps: [{ title: 'B', media: '/b.png' }] })
    expect(w.find('img').attributes('src')).toBe('/b.png')
  })
})

describe('FaqList open state follows the question', () => {
  const items = [
    { q: 'Q1', a: 'A1' },
    { q: 'Q2', a: 'A2' },
  ]
  const openQuestions = (w: VueWrapper<any>) => w.findAll('details').filter((d) => (d.element as HTMLDetailsElement).open).map((d) => d.find('summary').text())
  it('filtering out the open question leaves the others closed', async () => {
    const w = track(mount(FaqList, { props: { items, defaultOpen: [0] } }))
    await w.setProps({ items: [items[1]] })
    expect(openQuestions(w)).toEqual([])
  })
  it('applies defaultOpen when items arrive after mount', async () => {
    const w = track(mount(FaqList, { props: { items: [], defaultOpen: [1] } }))
    await w.setProps({ items })
    expect(openQuestions(w)).toEqual(['Q2'])
  })
})

describe('CookieConsent', () => {
  const categories = [{ id: 'analytics', label: 'Analytics' }]
  it('follows a model mutated in place', async () => {
    const model = reactive<Record<string, boolean>>({ analytics: true })
    const w = track(mount(CookieConsent, { props: { categories, modelValue: model, variant: 'inline' } }))
    model.analytics = false
    await settle()
    expect(w.find('[role="switch"]').attributes('aria-checked')).toBe('false')
    await w.find('[data-slot="cookie-consent-save"]').trigger('click')
    expect((w.emitted('change')![0][0] as any).categories.analytics).toBe(false)
  })
  it('limits the banner to the viewport and scrolls', () => {
    const w = track(mount(CookieConsent, { props: { categories } }))
    expect(w.find('[data-slot="cookie-consent"]').classes()).toEqual(expect.arrayContaining(['max-h-dvh', 'overflow-y-auto']))
  })
})

describe('primary surfaces keep focus and fields visible', () => {
  it.each([
    ['CtaBand', CtaBand, { headline: 'Deploy' }, '[data-slot="cta-band"]'],
    ['Hero', Hero, { title: 'Deploy', variant: 'full-bleed' }, '[data-slot="hero"]'],
  ])('%s', (_name, component, props, selector) => {
    const w = track(mount(component as any, { props }))
    const classes = w.find(selector).classes()
    expect(classes).toEqual(expect.arrayContaining(['**:focus-visible:outline-primary-foreground', '**:focus-visible:outline-solid', '**:not-read-only:bg-background', '**:not-read-only:text-foreground']))
  })
  it('CtaBand on a muted tone keeps its classes', () => {
    const w = track(mount(CtaBand, { props: { headline: 'Deploy', tone: 'muted' } }))
    expect(w.html()).not.toContain('**:')
  })
})

describe('ContactLink addresses', () => {
  const href = (props: Record<string, unknown>) => track(mount(ContactLink, { props })).find('[data-slot="contact-link"]').attributes('href')
  it.each([
    ['+44 (0) 20 7946 0958', 'tel:+442079460958'],
    ['+1 555 0100 ext. 1005', 'tel:+15550100;ext=1005'],
    ['+1 555 0100 x1005', 'tel:+15550100;ext=1005'],
  ])('dials %s', (value, expected) => expect(href({ type: 'tel', value })).toBe(expected))
  it('renders a number spelled with letters as text', () => {
    const w = track(mount(ContactLink, { props: { type: 'tel', value: '1-800-FLOWERS' } }))
    expect(w.element.tagName).toBe('SPAN')
    expect(w.text()).toBe('1-800-FLOWERS')
  })
  it('encodes reserved characters of an address', () => {
    expect(href({ value: 'a#1?b%&@example.com' })).toBe('mailto:a%231%3Fb%25%26@example.com')
  })
})

describe('BlogCard dates', () => {
  it('reads a date-time without a zone as UTC', () => {
    const zone = process.env.TZ
    process.env.TZ = 'America/Los_Angeles'
    try {
      expect(formatIsoDate('2024-03-01T23:00:00')).toBe('Mar 1, 2024')
    } finally {
      process.env.TZ = zone
    }
  })
  it('uses the ConfigProvider locale', () => {
    const w = provide(BlogCard, { title: 'Post', date: '2026-03-05' }, { locale: 'de-DE' })
    expect(w.find('time').text()).toContain('März')
    const grid = provide(BlogGrid, { items: [{ title: 'Post', date: '2026-03-05' }] }, { locale: 'de-DE' })
    expect(grid.find('time').text()).toContain('März')
  })
})

describe('ContactSection form handlers', () => {
  it.each(['onSubmitOnce', 'onSubmitCapture', 'onSubmitPassive'])('accepts %s', async (name) => {
    configureStrictMode('throw')
    const errors: unknown[] = []
    track(mount(ContactSection, { slots: { form: () => h('form', { [name]: () => {} }) }, global: { config: { errorHandler: (e: unknown) => errors.push(e) } } }))
    await settle()
    expect(errors).toEqual([])
  })
})

describe('built-in strings can be translated', () => {
  const labels = {
    'featureCard.externalHint': '(neuer Tab)',
    'featureCard.readAbout': 'Über {title}',
    'blogCard.readTime': '{count} Min.',
    'lightbox.unavailable': 'Kein Bild',
    'imageGrid.unavailable': 'Kein Bild',
    'testimonial.rating': '{rating} von 5',
    'statGrid.up': 'Gestiegen',
    'siteHeader.mobileNav': '{label} (mobil)',
  }
  it('FeatureCard, also through FeatureGrid', () => {
    for (const w of [
      provide(FeatureCard, { title: 'Logs', href: '/logs', external: true }, { labels }),
      provide(FeatureGrid, { items: [{ title: 'Logs', href: '/logs', external: true }] }, { labels }),
    ]) {
      expect(w.find('a').text()).toContain('Über Logs')
      expect(w.find('a .sr-only').text()).toBe('(neuer Tab)')
    }
  })
  it('BlogCard read time', () => {
    expect(provide(BlogCard, { title: 'Post', readTime: 5 }, { labels }).text()).toContain('5 Min.')
    expect(track(mount(BlogCard, { props: { title: 'Post', readTime: 5, labels: { readTime: '{count} Minuten' } } })).text()).toContain('5 Minuten')
  })
  it('image fallbacks', async () => {
    expect(provide(ImageGrid, { images: [{ src: '' }], lightbox: false }, { labels }).text()).toContain('Kein Bild')
    provide(Lightbox, { images: [{ src: '' }], open: true }, { labels })
    await settle()
    expect(q('[data-slot="lightbox-fallback"]')!.textContent!.trim()).toBe('Kein Bild')
  })
  it('rating, trend and mobile navigation names', () => {
    expect(provide(Testimonial, { quote: 'q', author: 'Sample name', rating: 4 }, { labels }).find('[role="img"]').attributes('aria-label')).toBe('4 von 5')
    expect(provide(StatGrid, { items: [{ value: 1, label: 'x', trend: 'up' }] }, { labels }).find('.sr-only').text()).toBe('Gestiegen')
    const header = provide(SiteHeader, { links: [{ label: 'Docs', href: '/docs' }], modelValue: true }, { labels })
    expect(header.find('[data-slot="site-header-mobile"] nav').attributes('aria-label')).toBe('Main (mobil)')
  })
})

describe('numbers follow a locale', () => {
  it('StatCounter and StatGrid use prop, then provider, then en-US', () => {
    expect(provide(StatCounter, { value: 1234.5, decimals: 1 }, { locale: 'de-DE' }).text()).toBe('1.234,5')
    expect(provide(StatGrid, { items: [{ value: 1234.5, decimals: 1, label: 'x' }] }, { locale: 'de-DE' }).find('[data-slot="stat-counter"]').text()).toBe('1.234,5')
    expect(track(mount(StatGrid, { props: { locale: 'de-DE', items: [{ value: 1234, label: 'x' }] } })).find('[data-slot="stat-counter"]').text()).toBe('1.234')
    expect(track(mount(StatCounter, { props: { value: 1234 } })).text()).toBe('1,234')
  })
})

describe('data-driven links never run script', () => {
  const bad = 'javascript:alert(1)'
  it.each([
    ['SocialLinks', SocialLinks, { links: [{ label: 'x', href: bad, icon: faCheck }] }],
    ['TeamMemberCard', TeamMemberCard, { name: 'Sample name', links: [{ label: 'x', href: bad }] }],
    ['SiteHeader', SiteHeader, { brand: 'b', brandHref: bad, variant: 'with-announcement', announcement: 'a', announcementHref: bad, links: [{ label: 'x', href: bad }], linkGroups: [{ title: 't', links: [{ label: 'y', href: bad }] }], modelValue: true }],
    ['SiteFooter', SiteFooter, { columns: [{ title: 't', links: [{ label: 'x', href: bad }] }], legalLinks: [{ label: 'y', href: bad }] }],
    ['SiteFooter flat', SiteFooter, { variant: 'simple', links: [{ label: 'x', href: bad }] }],
    ['Hero', Hero, { title: 't', variant: 'announcement', announcement: 'a', announcementHref: bad }],
    ['LogoCloud', LogoCloud, { logos: [{ name: 'x', href: bad }] }],
    ['FeatureCard', FeatureCard, { title: 't', href: bad }],
    ['BlogCard', BlogCard, { title: 't', href: bad }],
  ])('%s', (_name, component, props) => {
    const w = track(mount(component as any, { props }))
    expect(w.html()).not.toContain('javascript:')
  })
})

describe('TieredPricing and RateCard precision', () => {
  const tiers: PricingTier[] = [{ upTo: null, rate: 0.00000015 }]
  it('shows sub-micro rates and sub-cent totals', () => {
    const w = track(mount(TieredPricing, { props: { tiers, usage: 1000, caption: 'Sample' } }))
    expect(w.find('[data-slot="tiered-pricing-rate"]').text()).toBe('$0.00000015')
    expect(w.find('[data-slot="tiered-pricing-total"]').text()).toContain('$0.00015')
    const card = track(mount(RateCard, { props: { caption: 'Sample', items: [{ name: 'Sample', unit: 'token', rate: 0.0000025 }] } }))
    expect(card.find('[data-slot="rate-card-rate"]').text()).toBe('$0.0000025')
  })
  it('takes the fraction digits from the currency', () => {
    const rate = (currency: string, value: number) =>
      track(mount(RateCard, { props: { currency, caption: 'Sample', items: [{ name: 'Sample', unit: 'call', rate: value }] } })).find('[data-slot="rate-card-rate"]').text()
    expect(rate('JPY', 5)).toBe('¥5')
    expect(rate('KWD', 1.2345)).toMatch(/1\.2345$/)
    expect(rate('USD', 5)).toBe('$5.00')
  })
  it.each([
    ['Infinity', { upTo: Infinity, rate: 0.5 }],
    ['omitted', { rate: 0.5 }],
  ])('treats an upTo of %s as open-ended', (_n, top) => {
    expect(tierTotal([{ upTo: 100, rate: 1 }, top as PricingTier], 1000)).toBe(550)
  })
  it('warns about a skipped tier', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const list = [{ upTo: 100, rate: 1 }, { upTo: null, rate: '0.5' }] as unknown as PricingTier[]
    expect(normalizeTiers(list)).toHaveLength(1)
    track(mount(TieredPricing, { props: { tiers: list, caption: 'Sample' } }))
    await settle()
    expect(warn.mock.calls.join(' ')).toContain('tiers[1]')
  })
})

describe('SectionReveal with a tall section', () => {
  it('reveals once the visible part fills enough of the viewport', async () => {
    const seen: { cb: IntersectionObserverCallback; options?: IntersectionObserverInit }[] = []
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: IntersectionObserverCallback, options?: IntersectionObserverInit) {
          seen.push({ cb, options })
        }
        observe() {}
        disconnect() {}
      },
    )
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top: 2000, bottom: 8000, height: 6000 } as DOMRect)
    const w = track(mount(SectionReveal, { props: { enabled: true } }))
    const thresholds = seen[0].options!.threshold as number[]
    expect(thresholds[0]).toBe(0)
    expect(thresholds).toContain((0.15 * window.innerHeight) / 6000)
    const entry = (height: number) => [{ isIntersecting: true, intersectionRatio: height / 6000, intersectionRect: { height }, rootBounds: { height: 700 } }] as unknown as IntersectionObserverEntry[]
    seen[0].cb(entry(1), {} as IntersectionObserver)
    await nextTick()
    expect(w.attributes('data-revealed')).toBe('false')
    seen[0].cb(entry(120), {} as IntersectionObserver)
    await nextTick()
    expect(w.attributes('data-revealed')).toBe('true')
  })
})

describe('Marquee clone', () => {
  it('cannot be focused and repeats no ids, also after the content changes', async () => {
    const label = ref('one')
    const w = track(
      mount(defineComponent(() => () => h(Marquee, null, { default: () => h('a', { id: 'logo-link', href: '/x' }, label.value) })), { attachTo: document.body }),
    )
    await settle()
    const clone = () => w.find('[data-slot="marquee-clone"] a').element
    expect(clone().getAttribute('tabindex')).toBe('-1')
    expect(document.querySelectorAll('#logo-link')).toHaveLength(1)
    expect(w.find('[data-slot="marquee-content"] a').attributes('tabindex')).toBeUndefined()
    label.value = 'two'
    await settle()
    expect(clone().getAttribute('tabindex')).toBe('-1')
    expect(document.querySelectorAll('#logo-link')).toHaveLength(1)
  })
})

describe('TestimonialSlider', () => {
  it('measures again when slides are added', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300)
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.children.length * 300
    })
    const item = { quote: 'Sample quote', author: 'Sample name' }
    const w = track(mount(TestimonialSlider, { props: { items: [item] }, attachTo: document.body }))
    await settle()
    const next = () => w.find('[data-slot="testimonial-slider-next"]').attributes('aria-disabled')
    expect(next()).toBe('true')
    await w.setProps({ items: [item, item, item] })
    await settle()
    expect(next()).toBeUndefined()
  })
})

describe('SiteHeader mobile menu', () => {
  it('leaves the open panel out of the scroll padding', () => {
    const header = document.createElement('header')
    header.innerHTML = '<div data-slot="site-header-mobile"></div>'
    document.body.appendChild(header)
    header.getBoundingClientRect = () => ({ height: 565 }) as DOMRect
    ;(header.firstElementChild as HTMLElement).getBoundingClientRect = () => ({ height: 500 }) as DOMRect
    const stop = trackStickyOffset(header)
    expect(document.documentElement.style.scrollPaddingTop).toBe('65px')
    stop()
  })
  it('keeps the panel inside the viewport below the bar', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockReturnValue(65)
    const w = track(mount(SiteHeader, { props: { links: [{ label: 'Docs', href: '/docs' }] }, attachTo: document.body }))
    await w.find('[data-slot="site-header-toggle"]').trigger('click')
    await settle()
    expect(w.find('[data-slot="site-header-mobile"]').attributes('style')).toContain('max-height: calc(100dvh - 65px)')
  })
})

describe('ScrollProgress', () => {
  it('binds a target that appears after mount', async () => {
    const w = track(mount(ScrollProgress, { props: { target: '#late' }, attachTo: document.body }))
    const box = document.createElement('div')
    box.id = 'late'
    Object.defineProperties(box, { scrollHeight: { value: 200 }, clientHeight: { value: 100 }, scrollTop: { value: 50 } })
    document.body.appendChild(box)
    await vi.waitFor(() => expect(w.attributes('aria-valuenow')).toBe('50'))
  })
})

describe('TieredPricing totals use the digits of the currency', () => {
  it.each([
    ['JPY', 1000, 3.5, '¥3,500'],
    ['JPY', 1, 3.5, '¥4'],
    ['KWD', 1000, 0.0012345, '1.235'],
    ['KWD', 1, 1.5, '1.500'],
  ])('%s: %d units at %d', (currency, usage, rate, expected) => {
    const w = track(mount(TieredPricing, { props: { currency, usage, caption: 'Sample', tiers: [{ upTo: null, rate }] } }))
    expect(w.find('[data-slot="tiered-pricing-total"]').text()).toContain(expected)
  })
})
