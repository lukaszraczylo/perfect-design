<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { cn } from '../../../lib/cn'
import { requireText } from '../../../lib/contract'
import type { BaseProps } from '../../../lib/types'
import { useToastStore, type Toast } from '../../../stores/toast'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import { checkAfterMount } from '../requireContent'
import { pick } from '../pick'
import ToastItem from '../ToastItem/ToastItem.vue'
import { TOAST_APPEARANCES, TOAST_LAYOUTS, type ToastAppearance, type ToastLayout } from '../ToastItem/variants'
import { TOASTER_POSITION_CLASSES as POSITIONS, type ToasterPosition } from './positions'

export type { ToasterPosition }

const DEFAULT_LABELS = { label: 'Notifications', actionsAvailable: 'Actions available', dismiss: 'Dismiss notification' }

export type ToasterLabels = typeof DEFAULT_LABELS

export interface ToasterProps extends BaseProps {
  position?: ToasterPosition
  /** Keep toasts on screen while the pointer is over or focus is inside the stack. */
  pauseOnHover?: boolean
  /** Accessible name of the notifications region. */
  label?: string
  /** Built-in strings: the region name, the announced action hint and the close button name. Also read from a ConfigProvider as `toaster.*`. */
  labels?: Partial<ToasterLabels>
  /** Show a countdown bar on every toast that has a finite duration. It freezes while the stack is held. */
  showProgress?: boolean
  /** Render toasts without their leading status icon. */
  hideIcons?: boolean
  /** Card layout of every toast: `default`, `compact` (dense) or `inline` (action at the end of the row). */
  layout?: ToastLayout
  /** Surface of every toast: `default` (popover with a tone border), `soft` (tinted) or `solid` (filled). */
  appearance?: ToastAppearance
}

/** The least time a toast stays after the stack or the tab is released. */
const RELEASE_DELAY_MS = 1000

const props = withDefaults(defineProps<ToasterProps>(), { position: 'bottom-right', pauseOnHover: true, label: undefined, labels: undefined, showProgress: false, hideIcons: false, layout: 'default', appearance: 'default' })

const configured = useConfigLabels('toaster', DEFAULT_LABELS)
const text = computed<ToasterLabels>(() => ({ ...configured.value, ...props.labels }))
const regionName = computed(() => props.label ?? text.value.label)

// The region is a landmark: blank would leave it unnamed. Toast titles are enforced by the store (`push` throws) and ToastItem.
checkAfterMount(() => requireText('Toaster', 'label', regionName.value, 'It is the accessible name of the notifications region.'))

const store = useToastStore()
const uid = useId()
const HOVER = `${uid}:hover`
const FOCUS = `${uid}:focus`
const HIDDEN = `${uid}:hidden`

const resolvedPosition = computed<ToasterPosition>(() => (Object.hasOwn(POSITIONS, props.position) ? props.position : 'bottom-right'))
const resolvedLayout = computed<ToastLayout>(() => pick(props.layout, TOAST_LAYOUTS, 'default'))
const resolvedAppearance = computed<ToastAppearance>(() => pick(props.appearance, TOAST_APPEARANCES, 'default'))
// DOM order == visual order: newest nearest the screen edge the stack is anchored to.
const displayed = computed(() => (resolvedPosition.value.startsWith('top') ? store.toasts.toReversed() : store.toasts))

function hold(reason: string) {
  if (props.pauseOnHover) store.pause(reason)
}
const release = (reason: string) => store.resume(reason, RELEASE_DELAY_MS)
function onFocusOut(e: FocusEvent) {
  const root = e.currentTarget as HTMLElement
  if (e.relatedTarget instanceof Node && root.contains(e.relatedTarget)) return
  release(FOCUS)
}
function onVisibility() {
  if (document.visibilityState === 'hidden') store.pause(HIDDEN)
  else release(HIDDEN)
}
onMounted(() => {
  document.addEventListener('visibilitychange', onVisibility)
  onVisibility()
  store.startTimers()
})
const region = ref<HTMLElement | null>(null)
/** Element that had focus before focus entered the stack, so it can get focus back. */
let outsideFocus: HTMLElement | null = null
function onFocusIn(e: FocusEvent) {
  const root = e.currentTarget as HTMLElement
  if (e.relatedTarget instanceof HTMLElement && !root.contains(e.relatedTarget)) outsideFocus = e.relatedTarget
  hold(FOCUS)
}
async function dismiss(id: string) {
  const items = region.value ? Array.from(region.value.querySelectorAll<HTMLElement>('[data-slot="toast"]')) : []
  const at = items.findIndex((el) => el.contains(document.activeElement))
  store.dismiss(id)
  if (at < 0) return
  // The dismissed toast had focus: move it to the next remaining toast, else back to where it was.
  await nextTick()
  const rest = Array.from(region.value?.querySelectorAll<HTMLElement>('[data-slot="toast"]') ?? [])
  const next = rest[Math.min(at, rest.length - 1)]?.querySelector<HTMLElement>('button')
  if (next) next.focus()
  else if (outsideFocus?.isConnected) outsideFocus.focus()
}

/** Escape on a focused toast dismisses that toast (and moves focus on, like the close button). */
function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Escape' || e.defaultPrevented || !region.value) return
  const items = Array.from(region.value.querySelectorAll<HTMLElement>('[data-slot="toast"]'))
  const at = items.findIndex((el) => el.contains(document.activeElement))
  const target = at < 0 ? undefined : displayed.value[at]
  if (!target) return
  e.preventDefault()
  void dismiss(target.id)
}

// Announcements go through two persistent, visually hidden live regions inside the (named) region, so
// screen readers reliably speak new toasts once. Warning and danger use the assertive one. Only the
// visible text is announced, plus "Actions available" when the toast has an action button.
const politeText = ref('')
const assertiveText = ref('')
function announceText(t: Toast) {
  return [t.title, t.description].filter(Boolean).join('. ') + (t.action ? `. ${text.value.actionsAvailable}` : '')
}
const signature = (t: Toast) => JSON.stringify([t.title, t.description, t.variant, t.action?.label])
const seen = new Map<string, string>(store.toasts.map((t) => [t.id, signature(t)]))
/** A removed element or an emptied stack sends no mouseleave or focusout, so release here. */
async function releaseLost() {
  if (!store.toasts.length) release(HOVER)
  await nextTick()
  if (!region.value?.contains(document.activeElement)) release(FOCUS)
}
watch(
  () => store.toasts.map((t) => `${t.id}:${signature(t)}`),
  async () => {
    const fresh = store.toasts.filter((t) => seen.get(t.id) !== signature(t))
    const removed = [...seen.keys()].filter((id) => !store.toasts.some((t) => t.id === id))
    for (const id of removed) seen.delete(id)
    if (removed.length) void releaseLost()
    if (!fresh.length) return
    for (const t of fresh) seen.set(t.id, signature(t))
    const urgent = fresh.filter((t) => t.variant === 'danger' || t.variant === 'warning').map(announceText)
    const calm = fresh.filter((t) => t.variant !== 'danger' && t.variant !== 'warning').map(announceText)
    // Clear first so an identical message is announced again.
    politeText.value = ''
    assertiveText.value = ''
    await nextTick()
    politeText.value = calm.join('. ')
    assertiveText.value = urgent.join('. ')
  },
)

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibility)
  for (const reason of [HOVER, FOCUS, HIDDEN]) release(reason)
})
</script>

<template>
  <section
    ref="region"
    data-slot="toaster"
    role="region"
    :aria-label="regionName"
    :data-position="resolvedPosition"
    :data-layout="resolvedLayout === 'default' ? undefined : resolvedLayout"
    :data-appearance="resolvedAppearance === 'default' ? undefined : resolvedAppearance"
    :class="cn('pointer-events-none fixed z-(--z-toast) flex w-full max-w-sm flex-col gap-2 p-4', POSITIONS[resolvedPosition], props.class)"
    @mouseenter="hold(HOVER)"
    @mouseleave="release(HOVER)"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
    @keydown="onKeydown"
  >
    <div data-slot="toaster-status" role="status" aria-live="polite" class="sr-only">{{ politeText }}</div>
    <div data-slot="toaster-alert" role="alert" aria-live="assertive" class="sr-only">{{ assertiveText }}</div>
    <ToastItem
      v-for="t in displayed"
      :key="t.id"
      :title="t.title"
      :description="t.description"
      :variant="t.variant"
      :action="t.action"
      :progress="showProgress"
      :duration="t.duration"
      :paused="store.paused"
      :revision="t.revision"
      :dismiss-label="text.dismiss"
      :hide-icon="hideIcons"
      :layout="resolvedLayout"
      :appearance="resolvedAppearance"
      :announce="false"
      @dismiss="dismiss(t.id)"
    />
  </section>
</template>
