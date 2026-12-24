<script setup lang="ts">
import { computed, nextTick, onUpdated, ref, useAttrs, watch } from 'vue'
import { cn } from '../../../lib/cn'
import { focusRing } from '../../../lib/styles'
import { nearestIndex, type ChartTipContent } from './tooltip'
/**
 * Internal tooltip shared by the charts: one box for the point or mark under the pointer, a tap or the keyboard, and one
 * polite status region that reads it. Disabled, it renders only its slot.
 */
const props = defineProps<{
  enabled?: boolean
  /** Name of the focusable plot. */
  name?: string
  /** ViewBox width, to turn SVG units into CSS pixels. */
  viewWidth?: number
  /** ViewBox positions of the points along `axis`. Without them every `[data-tip]` element in the slot is a stop. */
  positions?: readonly number[]
  axis?: 'x' | 'y'
  /** Active position (index into `positions`). */
  index?: number | null
  content?: (index: number) => ChartTipContent | undefined
}>()

defineOptions({ inheritAttrs: false })
const attrs = useAttrs()
const emit = defineEmits<{ pick: [index: number | null] }>()

const SNAP = 24 // px: a tap this close to a small mark picks it
const GAP = 8

const root = ref<HTMLElement | null>(null)
const box = ref<HTMLElement | null>(null)
const mark = ref<Element | null>(null)
/** `data-tip` of the mark; an attribute is not reactive, so it is read again after each update. */
const markText = ref<string | null>(null)
/** Only the chart being used announces; one that follows a synced cursor stays quiet. */
const own = ref(false)
const byMarks = computed(() => props.positions === undefined)
const stops = () => Array.from(root.value?.querySelectorAll('[data-tip]') ?? [])

const tip = computed<ChartTipContent | undefined>(() => {
  if (!props.enabled) return undefined
  if (!byMarks.value) return props.index === null || props.index === undefined ? undefined : props.content?.(props.index)
  return markText.value ? { title: markText.value } : undefined
})
const announcement = computed(() => {
  const t = tip.value
  if (!t || !own.value) return ''
  return [t.title, ...(t.rows ?? []).map((r) => `${r.name}: ${r.value}`)].filter(Boolean).join(', ')
})

const at = ref({ left: 0, top: 0 })
/** The drawing inside the plot and the CSS pixels of one SVG unit. */
function frame() {
  const host = root.value!.getBoundingClientRect()
  const svg = root.value!.querySelector('svg')?.getBoundingClientRect()
  const scale = svg?.width && props.viewWidth ? svg.width / props.viewWidth : 1
  return { host, x: svg?.left ?? host.left, y: svg?.top ?? host.top, scale }
}
function place() {
  if (!root.value || !tip.value) return
  const f = frame()
  let x = 0
  let y = 0
  if (byMarks.value) {
    const r = mark.value!.getBoundingClientRect()
    x = r.left + r.width / 2 - f.host.left
    y = r.top - f.host.top
  } else {
    const along = props.positions![props.index!] ?? 0
    const across = tip.value.at ?? 0
    x = f.x - f.host.left + (props.axis === 'y' ? across : along) * f.scale
    y = f.y - f.host.top + (props.axis === 'y' ? along : across) * f.scale
  }
  const w = box.value?.offsetWidth ?? 0
  const h = box.value?.offsetHeight ?? 0
  const host = root.value.getBoundingClientRect()
  const view = document.documentElement.clientWidth
  const from = Math.max(0, -host.left)
  const to = view ? Math.min(root.value.clientWidth, view - host.left) : root.value.clientWidth
  at.value = {
    left: Math.max(from, Math.min(x - w / 2, to - w)),
    top: y - h - GAP >= 0 ? y - h - GAP : y + GAP,
  }
}
watch(tip, () => void nextTick(place))

function nearestPosition(e: PointerEvent): number | null {
  const list = props.positions!
  if (!list.length) return null
  const f = frame()
  const p = props.axis === 'y' ? (e.clientY - f.y) / f.scale : (e.clientX - f.x) / f.scale
  return nearestIndex(list, p)
}
function markAt(e: PointerEvent): Element | null {
  const hit = (e.target as Element).closest?.('[data-tip]')
  if (hit) return hit
  let best: Element | null = null
  let near = SNAP
  for (const el of stops()) {
    const r = el.getBoundingClientRect()
    if ((!r.width && !r.height) || Math.max(r.width, r.height) > SNAP) continue
    const d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2)
    if (d <= near) [best, near] = [el, d]
  }
  return best
}

function show(el: Element | null) {
  mark.value = el
  markText.value = el?.getAttribute('data-tip') ?? null
  own.value = el !== null
}
onUpdated(() => {
  if (!mark.value) return
  if (!root.value?.contains(mark.value)) show(null)
  else markText.value = mark.value.getAttribute('data-tip')
})
function pick(index: number | null) {
  own.value = index !== null
  emit('pick', index)
}
const clear = () => (byMarks.value ? show(null) : pick(null))

function onPointer(e: PointerEvent) {
  if (byMarks.value) show(markAt(e))
  else pick(nearestPosition(e))
}
function onLeave(e: PointerEvent) {
  // A finger leaves as soon as it lifts; the box stays until another tap or a blur.
  if (e.pointerType !== 'touch') clear()
}
function onFocusin(e: FocusEvent) {
  const el = (e.target as Element).closest('[data-tip]')
  if (byMarks.value && el) show(el)
}
function onFocusout(e: FocusEvent) {
  if (!root.value?.contains(e.relatedTarget as Node | null)) clear()
}
const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
function onKeydown(e: KeyboardEvent) {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
  if (e.key === 'Escape') {
    if (!tip.value) return
    e.preventDefault()
    e.stopPropagation()
    clear()
    return
  }
  if (!(e.key in STEP) && e.key !== 'Home' && e.key !== 'End') return
  const list = byMarks.value ? stops() : (props.positions ?? [])
  if (!list.length) return
  e.preventDefault()
  const now = byMarks.value ? (list as Element[]).indexOf(mark.value!) : (props.index ?? -1)
  const step = STEP[e.key]
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : now < 0 ? (step! > 0 ? 0 : list.length - 1) : Math.max(0, Math.min(list.length - 1, now + step!))
  if (byMarks.value) show(list[next] as Element)
  else pick(next)
}
</script>

<template>
  <div
    v-if="enabled"
    ref="root"
    data-slot="chart-plot"
    role="group"
    tabindex="0"
    :aria-label="name"
    :class="cn('relative w-full min-w-0 rounded-md', focusRing, attrs.class as string | undefined)"
    @pointermove="onPointer"
    @pointerdown="onPointer"
    @pointerleave="onLeave"
    @focusin="onFocusin"
    @focusout="onFocusout"
    @keydown="onKeydown"
  >
    <slot />
    <div
      v-if="tip"
      ref="box"
      data-slot="chart-tooltip"
      aria-hidden="true"
      class="pointer-events-none absolute z-10 w-max max-w-full rounded-md border bg-popover px-2.5 py-1.5 text-xs break-words text-popover-foreground shadow-md forced-colors:border-[CanvasText]"
      :style="{ left: `${at.left}px`, top: `${at.top}px` }"
    >
      <p v-if="tip.title" data-slot="chart-tooltip-title" class="font-medium"><bdi>{{ tip.title }}</bdi></p>
      <p v-for="(r, i) in tip.rows ?? []" :key="i" data-slot="chart-tooltip-row" class="flex items-center gap-1.5">
        <span v-if="r.swatch" aria-hidden="true" :class="['size-2 shrink-0 rounded-full forced-colors:forced-color-adjust-none', r.swatch]" />
        <bdi class="min-w-0 text-muted-foreground">{{ r.name }}</bdi>
        <span class="ms-auto ps-2 tabular-nums">{{ r.value }}</span>
      </p>
    </div>
    <span data-slot="chart-tooltip-status" role="status" class="sr-only">{{ announcement }}</span>
  </div>
  <slot v-else />
</template>
