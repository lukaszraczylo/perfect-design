import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { configureStrictMode } from '../../lib/contract'
import { useToastStore } from '../../stores/toast'
import ShortcutsDialog from '../overlays/ShortcutsDialog/ShortcutsDialog.vue'
import Alert from './Alert/Alert.vue'
import AsyncBoundary from './AsyncBoundary/AsyncBoundary.vue'
import Banner from './Banner/Banner.vue'
import Callout from './Callout/Callout.vue'
import ConfirmDialog from './ConfirmDialog/ConfirmDialog.vue'
import ConfirmHost from './ConfirmDialog/ConfirmHost.vue'
import { useConfirmStore } from './ConfirmDialog/useConfirm'
import NotificationList from './NotificationList/NotificationList.vue'
import StaleNotice from './StaleNotice/StaleNotice.vue'
import Toaster from './Toaster/Toaster.vue'
import { formatNotificationTime } from './NotificationList/time'
import TypingIndicator from './TypingIndicator/TypingIndicator.vue'
import ToastItem from './ToastItem/ToastItem.vue'
import ConfigProvider from '../layout/ConfigProvider/ConfigProvider.vue'

const wrappers: VueWrapper[] = []
function open(render: () => unknown) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const w = mount(defineComponent({ setup: () => render as never }), { attachTo: document.body, global: { plugins: [pinia] } })
  wrappers.push(w)
  return w
}
const q = <T extends HTMLElement = HTMLElement>(s: string) => document.body.querySelector<T>(s)!
const all = (s: string) => Array.from(document.body.querySelectorAll<HTMLElement>(s))
const tick = async () => {
  for (let i = 0; i < 6; i++) await nextTick()
}
function deferred<T = unknown>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((a, b) => ((resolve = a), (reject = b)))
  return { promise, resolve, reject }
}
function visibility(state: 'hidden' | 'visible') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state })
  document.dispatchEvent(new Event('visibilitychange'))
}

afterEach(() => {
  wrappers.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
  delete (document as { visibilityState?: unknown }).visibilityState
  document.body.innerHTML = ''
  localStorage.clear()
  configureStrictMode('off')
})

describe('Toaster timers', () => {
  beforeEach(() => vi.useFakeTimers())
  const setup = () => {
    open(() => h(Toaster))
    return useToastStore()
  }
  const hover = (type: string) => q('[data-slot="toaster"]').dispatchEvent(new MouseEvent(type))

  it('a keyed replacement, clear, dismiss and the cap all apply while hovered', async () => {
    const s = setup()
    s.push({ title: 'Uploading 10%', key: 'u' })
    await tick()
    hover('mouseenter')
    s.push({ title: 'Uploading 90%', key: 'u' })
    await tick()
    expect(all('[data-slot="toast-title"]').map((e) => e.textContent)).toEqual(['Uploading 90%'])
    for (let i = 0; i < 9; i++) s.push({ title: `t${i}` })
    await tick()
    expect(all('[data-slot="toast"]')).toHaveLength(5)
    s.dismiss(s.toasts[0].id)
    await tick()
    expect(all('[data-slot="toast"]')).toHaveLength(4)
    s.clear()
    await tick()
    expect(all('[data-slot="toast"]')).toHaveLength(0)
  })

  it('an emptied stack releases the hover, so the next toast still expires', async () => {
    const s = setup()
    s.push({ title: 'a' })
    await tick()
    hover('mouseenter')
    q('[data-slot="toast-dismiss"]').click()
    await tick()
    s.push({ title: 'b', duration: 1000 })
    await tick()
    vi.advanceTimersByTime(1000)
    expect(s.toasts).toHaveLength(0)
  })

  it('a pointer passing over and leaving does not remove the focused toast', async () => {
    const s = setup()
    s.push({ title: 'Deleted', duration: 500, action: { label: 'Undo', onClick: () => {} } })
    await tick()
    q('[data-slot="toast-action"]').focus()
    hover('mouseenter')
    hover('mouseleave')
    vi.advanceTimersByTime(10_000)
    await tick()
    expect(document.activeElement).toBe(q('[data-slot="toast-action"]'))
  })

  it('does not count while the tab is hidden', async () => {
    const s = setup()
    s.push({ title: 'a', duration: 2000 })
    await tick()
    visibility('hidden')
    vi.advanceTimersByTime(60_000)
    expect(s.toasts).toHaveLength(1)
    visibility('visible')
    vi.advanceTimersByTime(1999)
    expect(s.toasts).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(s.toasts).toHaveLength(0)
  })

  it('announces an updated toast again', async () => {
    const s = setup()
    const id = s.push({ title: 'Saving', duration: 0 })
    await tick()
    s.update(id, { title: 'Not saved', variant: 'danger' })
    await tick()
    expect(q('[data-slot="toaster-alert"]').textContent).toBe('Not saved')
  })
})

describe('Toaster names and live regions', () => {
  it('its live regions stay exposed when a modal hides the rest of the page', () => {
    open(() => h(Toaster))
    expect(q('[data-slot="toaster-status"]').getAttribute('aria-live')).toBe('polite')
    expect(q('[data-slot="toaster-alert"]').getAttribute('aria-live')).toBe('assertive')
  })

  it.each([
    ['labels prop', () => h(Toaster, { labels: { label: 'Meldungen', actionsAvailable: 'Aktionen', dismiss: 'Schliessen' } })],
    ['ConfigProvider', () => h(ConfigProvider, { labels: { 'toaster.label': 'Meldungen', 'toaster.actionsAvailable': 'Aktionen', 'toaster.dismiss': 'Schliessen' } }, () => h(Toaster))],
  ])('translates the region, action hint and close name through the %s', async (_n, render) => {
    open(render)
    useToastStore().push({ title: 'Ok', duration: 0, action: { label: 'Go', onClick: () => {} } })
    await tick()
    expect(q('[data-slot="toaster"]').getAttribute('aria-label')).toBe('Meldungen')
    expect(q('[data-slot="toaster-status"]').textContent).toBe('Ok. Aktionen')
    expect(q('[data-slot="toast-dismiss"]').getAttribute('aria-label')).toBe('Schliessen')
  })

  it('a standalone ToastItem reads the configured close name', () => {
    open(() => h(ConfigProvider, { labels: { 'toaster.dismiss': 'Fermer' } }, () => h(ToastItem, { title: 'x' })))
    expect(q('[data-slot="toast-dismiss"]').getAttribute('aria-label')).toBe('Fermer')
  })
})

describe('AsyncBoundary refetch', () => {
  const content = { default: (s: { data: unknown; refreshing: boolean }) => h('p', { 'data-refreshing': String(s.refreshing) }, String((s.data as { name: string }).name)) }
  async function loaded(props: Record<string, unknown>) {
    const first = deferred<{ name: string }>()
    const state = ref<Record<string, unknown>>({ promise: first.promise, onRetry: () => {}, ...props })
    open(() => h(AsyncBoundary, state.value, content))
    first.resolve({ name: 'old' })
    await tick()
    if (props.delay) vi.advanceTimersByTime(props.delay as number)
    await tick()
    return state
  }
  const root = () => q('[data-slot="async-boundary"]')

  it('with delay, keeps the last value until the loader shows', async () => {
    vi.useFakeTimers()
    const state = await loaded({ delay: 200 })
    state.value = { ...state.value, promise: deferred().promise }
    await tick()
    expect(root().querySelector('p')!.textContent).toBe('old')
    vi.advanceTimersByTime(200)
    await tick()
    expect(root().getAttribute('data-state')).toBe('loading')
  })

  it('keepContent keeps the content, marks it busy, then shows the new value', async () => {
    const state = await loaded({ keepContent: true })
    const next = deferred<{ name: string }>()
    state.value = { ...state.value, promise: next.promise }
    await tick()
    expect(root().getAttribute('data-state')).toBe('success')
    expect(root().getAttribute('aria-busy')).toBe('true')
    expect(root().querySelector('p')!.textContent).toBe('old')
    expect(root().querySelector('p')!.dataset.refreshing).toBe('true')
    next.resolve({ name: 'new' })
    await tick()
    expect(root().querySelector('p')!.textContent).toBe('new')
    expect(root().getAttribute('aria-busy')).toBeNull()
    expect(root().querySelector('p')!.dataset.refreshing).toBe('false')
  })

  it('keepContent still shows a failed refetch', async () => {
    const state = await loaded({ keepContent: true })
    const next = deferred()
    state.value = { ...state.value, promise: next.promise }
    await tick()
    next.reject(new Error('nope'))
    await tick()
    expect(root().getAttribute('data-state')).toBe('error')
  })

  it('retry keeps focus on the boundary', async () => {
    const state = ref('error')
    open(() => h(AsyncBoundary, { state: state.value as 'error', onRetry: () => (state.value = 'loading') }, { default: () => h('p', 'x') }))
    await tick()
    const retry = q('[data-slot="async-boundary"] button')
    retry.focus()
    retry.click()
    await tick()
    expect(document.activeElement).toBe(q('[data-slot="async-boundary"]'))
  })
})

describe('focus after dismiss', () => {
  it('Callout moves focus to the next control', async () => {
    open(() => h('div', [h(Callout, { title: 't', dismissible: true }), h('button', { id: 'next' }, 'n')]))
    await tick()
    const x = q('[data-slot="callout-dismiss"]')
    x.focus()
    x.click()
    await tick()
    expect(document.activeElement).toBe(q('#next'))
  })

  const items = () => [
    { id: 1, title: 'one' },
    { id: 2, title: 'two' },
  ]

  it('NotificationList dismiss focuses the neighbouring row, then the list', async () => {
    open(() => h(NotificationList, { items: items(), dismissible: true }))
    await tick()
    for (const expected of ['two', null]) {
      const x = q('[data-slot="notification-list-dismiss"]')
      x.focus()
      x.click()
      await tick()
      if (expected) expect(document.activeElement!.textContent).toContain(expected)
      else expect(document.activeElement).toBe(q('[data-slot="notification-list"]'))
    }
  })

  it('NotificationList mark all focuses the count', async () => {
    open(() => h(NotificationList, { items: items() }))
    await tick()
    const all = q('[data-slot="notification-list-mark-all"]')
    all.focus()
    all.click()
    await tick()
    expect(document.activeElement).toBe(q('[data-slot="notification-list-count"]'))
  })

  it.each(['java\tscript:alert(1)', '\u0001javascript:alert(1)', 'data:text/html,x'])('NotificationList renders no link for %j', async (href) => {
    open(() => h(NotificationList, { items: [{ id: 1, title: 'x', href }] }))
    await tick()
    expect(q('[data-slot="notification-list-item"] a')).toBeNull()
  })
})

describe('StaleNotice', () => {
  const NOW = new Date('2026-03-01T12:00:00Z').getTime()
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })

  it('a refreshed timestamp never reads as being in the future', async () => {
    const at = ref(NOW)
    open(() => h(StaleNotice, { timestamp: at.value }))
    await tick()
    vi.advanceTimersByTime(29_000)
    at.value = Date.now()
    await tick()
    expect(q('time').textContent).toBe('just now')
  })

  it('announces only the change to stale, not the ticking time', async () => {
    open(() => h(StaleNotice, { timestamp: NOW, staleAfter: 60_000, refreshable: true }))
    await tick()
    const status = q('[data-slot="stale-notice-status"]')
    expect(q('[data-slot="stale-notice"]').getAttribute('role')).toBeNull()
    expect(status.getAttribute('role')).toBe('status')
    vi.advanceTimersByTime(30_000)
    await tick()
    expect(status.textContent).toBe('')
    vi.advanceTimersByTime(60_000)
    await tick()
    expect(status.textContent).toBe('Data may be out of date.')
  })

  it('says "now" in the locale, and translates "unknown"', async () => {
    open(() => h(StaleNotice, { timestamp: NOW, locale: 'de' }))
    open(() => h(StaleNotice, { timestamp: null, labels: { unknown: 'unbekannt' } }))
    await tick()
    expect(all('[data-slot="stale-notice-text"]')[0].textContent).toContain('jetzt')
    expect(all('[data-slot="stale-notice-text"]')[1].textContent).toContain('unbekannt')
  })

  it('reads every string from a ConfigProvider', async () => {
    const labels = { 'staleNotice.label': 'Stand', 'staleNotice.staleLabel': 'Alt.', 'staleNotice.refresh': 'Neu', 'staleNotice.justNow': 'eben' }
    open(() => h(ConfigProvider, { labels }, () => h(StaleNotice, { timestamp: NOW, staleAfter: -1, refreshable: true })))
    await tick()
    expect(q('[data-slot="stale-notice"]').textContent).toMatch(/Alt\.\s+Stand\s+eben\s+Neu/)
  })
})

describe('ConfirmDialog', () => {
  it('forgets the error once the parent closes it', async () => {
    const state = ref({ open: true, title: 'Delete A?' })
    open(() => h(ConfirmDialog, { ...state.value, onConfirm: () => Promise.reject(new Error('A is locked')), 'onUpdate:open': () => {} }))
    await tick()
    q('[data-slot="confirm-dialog-confirm"]').click()
    await tick()
    expect(q('[data-slot="confirm-dialog-error"]')).not.toBeNull()
    state.value = { open: false, title: 'Delete A?' }
    await tick()
    state.value = { open: true, title: 'Delete B?' }
    await tick()
    expect(q('[data-slot="confirm-dialog-error"]')).toBeNull()
  })

  it('without a description the dialog is not described by its title again', async () => {
    open(() => h(ConfirmDialog, { open: true, title: 'Delete user?', onConfirm: () => {} }))
    await tick()
    const id = q('[role="alertdialog"]').getAttribute('aria-describedby')
    expect(id ? document.getElementById(id)!.textContent : '').toBe('')
  })

  it('confirm() from a page that mounts before the ConfirmHost waits for it', async () => {
    configureStrictMode('throw')
    let answer!: Promise<boolean>
    const Page = defineComponent({
      mounted() {
        answer = useConfirmStore().confirm({ title: 'Leave?' })
      },
      render: () => h('p'),
    })
    open(() => h('div', [h(Page), h(ConfirmHost)]))
    await tick()
    useConfirmStore().accept()
    await expect(answer).resolves.toBe(true)
  })

  it('confirm() from a component rejects when no ConfirmHost follows', async () => {
    configureStrictMode('throw')
    let answer!: Promise<boolean>
    const Page = defineComponent({
      mounted() {
        answer = useConfirmStore().confirm({ title: 'Leave?' })
        answer.catch(() => {})
      },
      render: () => h('p'),
    })
    open(() => h(Page))
    await expect(answer).rejects.toThrow(/ConfirmHost/)
    expect(useConfirmStore().queue).toHaveLength(0)
  })
})

describe('Banner storageKey', () => {
  it('shows a new announcement on the same instance', async () => {
    const key = ref('v1')
    open(() => h(Banner, { storageKey: key.value, dismissible: true }, () => 'msg'))
    await tick()
    q('[data-slot="banner-dismiss"]').click()
    await tick()
    key.value = 'v2'
    await tick()
    expect(q('[data-slot="banner"]')).not.toBeNull()
    key.value = 'v1'
    await tick()
    expect(q('[data-slot="banner"]')).toBeNull()
  })
})

describe.each([
  ['alert', Alert],
  ['banner', Banner],
  ['callout', Callout],
])('%s v-model:open', (slot, component) => {
  it('follows the parent and reports its own dismissal', async () => {
    const shown = ref(true)
    open(() => h(component as never, { open: shown.value, 'onUpdate:open': (v: boolean) => (shown.value = v), dismissible: true }, () => 'msg'))
    await tick()
    q(`[data-slot="${slot}-dismiss"]`).click()
    await tick()
    expect(shown.value).toBe(false)
    expect(q(`[data-slot="${slot}"]`)).toBeNull()
    shown.value = true
    await tick()
    expect(q(`[data-slot="${slot}"]`)).not.toBeNull()
  })
})

describe('Banner v-model:open with a remembered dismissal', () => {
  it('tells the parent, and the parent can reopen it', async () => {
    localStorage.setItem('pd-banner:seen', '1')
    const shown = ref(true)
    open(() => h(Banner, { open: shown.value, storageKey: 'seen', 'onUpdate:open': (v: boolean) => (shown.value = v) }, () => 'msg'))
    await tick()
    expect(shown.value).toBe(false)
    shown.value = true
    await tick()
    expect(q('[data-slot="banner"]')).not.toBeNull()
  })
})

describe.each([
  ['alert', Alert],
  ['banner', Banner],
])('%s danger alias', (slot, component) => {
  it('variant="danger" renders as destructive', async () => {
    open(() => h(component as never, { variant: 'danger' }, () => 'msg'))
    await tick()
    expect(q(`[data-slot="${slot}"]`).dataset.variant).toBe('destructive')
    expect(q(`[data-slot="${slot}"]`).getAttribute('role')).toBe('alert')
  })
})

describe('ShortcutsDialog translation', () => {
  it('translates the General heading, "then" and the spoken key names', async () => {
    const labels = { general: 'Allgemein', then: 'dann', questionMark: 'Fragezeichen', hotkeyLabel: 'Tastenkürzel zeigen' }
    open(() => h(ShortcutsDialog, { open: true, title: 'Tasten', labels, shortcuts: [{ keys: 'g then d', description: 'Zum Start' }] }))
    await tick()
    const text = q('[data-slot="shortcuts-dialog-body"]').textContent!
    expect(text).toContain('Allgemein')
    expect(text).toContain('Fragezeichen')
    expect(text).toContain('Tastenkürzel zeigen')
    expect(text).toContain('G dann D')
    expect(text).not.toContain('General')
    expect(text).not.toContain('then')
  })
})

describe('server rendering', () => {
  it('NotificationList times render the same text on any runtime locale before mount', () => {
    const toLocale = vi.spyOn(Date.prototype, 'toLocaleString')
    formatNotificationTime(0, null)
    expect(toLocale).toHaveBeenCalledWith('en', { timeZone: 'UTC' })
    toLocale.mockRestore()
  })

  it('TypingIndicator plain is phrasing content, so it can sit in a paragraph', () => {
    const plain = mount(TypingIndicator, { props: { variant: 'plain' } })
    expect(plain.element.tagName).toBe('SPAN')
    expect(mount(TypingIndicator).element.tagName).toBe('DIV')
  })

  it('toasts carried over from the server keep unique ids and get a timer when the Toaster mounts', async () => {
    vi.useFakeTimers()
    const pinia = createPinia()
    // The next client id, as a server render with a fresh module counter would have produced it.
    setActivePinia(createPinia())
    const next = Number(useToastStore().push({ title: 'probe' }).split('-')[1]) + 1
    useToastStore().clear()
    pinia.state.value['pd-toasts'] = { toasts: [{ id: `toast-${next}`, title: 'Saved on server', variant: 'default', duration: 1000 }], reasons: [] }
    setActivePinia(pinia)
    wrappers.push(mount(Toaster, { attachTo: document.body, global: { plugins: [pinia] } }))
    const s = useToastStore()
    const id = s.push({ title: 'Client toast', duration: 0 })
    expect(id).not.toBe(`toast-${next}`)
    vi.advanceTimersByTime(1000)
    expect(s.toasts.map((t) => t.title)).toEqual(['Client toast'])
  })
})

describe('a loading action keeps keyboard focus', () => {
  const ErrorStateCase = async () => (await import('./ErrorState/ErrorState.vue')).default
  it.each([
    ['ErrorState', 'error-state-retry', async () => ({ component: await ErrorStateCase(), props: { retrying: true, onRetry: () => {} } })],
    ['StaleNotice', 'stale-notice-refresh', async () => ({ component: StaleNotice, props: { timestamp: new Date(), refreshable: true, refreshing: true, onRefresh: () => {} } })],
  ])('%s', async (_name, slot, make) => {
    const { component, props } = await make()
    const w = mount(component, { props: props as never, attachTo: document.body })
    await nextTick()
    const button = w.find(`[data-slot="${slot}"]`)
    expect(button.attributes('aria-disabled')).toBe('true')
    expect(button.attributes('disabled')).toBeUndefined()
    w.unmount()
  })

  it('ConfirmDialog confirm while the action runs', async () => {
    const w = mount(ConfirmDialog, { props: { open: true, title: 'Delete', onConfirm: () => new Promise<void>(() => {}) }, attachTo: document.body })
    await nextTick()
    await nextTick()
    const button = document.querySelector<HTMLButtonElement>('[data-slot="confirm-dialog-confirm"]')!
    button.click()
    await nextTick()
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.hasAttribute('disabled')).toBe(false)
    w.unmount()
    document.body.innerHTML = ''
  })
})
