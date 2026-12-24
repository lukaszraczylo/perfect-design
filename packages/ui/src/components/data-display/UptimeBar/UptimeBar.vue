<script setup lang="ts">
import ChartTooltip from '../_chart/ChartTooltip.vue'
import { computed, ref } from 'vue'
import { cn } from '../../../lib/cn'
import { requireOneOf, violation } from '../../../lib/contract'
import type { BaseProps } from '../../../lib/types'
import { useMountedCheck } from '../_shared/contract'
import { useChartText, type ChartLabels } from '../_chart/useChartText'
import { oneOf } from '../_chart/chartKit'
import { useMeasuredWidth } from '../_chart/useMeasuredWidth'
import { UPTIME_DENSE_AT, UPTIME_SIZES, UPTIME_STATES, uptimeBarVariants, uptimeSegmentVariants, type UptimeSize, type UptimeState } from './variants'
import { useAttrs } from 'vue'

export interface UptimeSegment {
  state: UptimeState
  /** What the segment stands for, e.g. the time of the check. Shown in its tooltip and in the summary. */
  label?: string
}

export interface UptimeSummarySlotProps {
  total: number
  counts: Record<UptimeState, number>
  /** The default summary text, e.g. "28 checks: 26 up, 1 degraded, 1 down". */
  text: string
}

export interface UptimeBarProps extends BaseProps {
  /** One segment per check or period, oldest first. Unknown states are drawn as `unknown`. */
  segments: UptimeSegment[]
  /** Accessible name, e.g. "API checks, last 28 days". */
  label?: string
  /** Replaces the state names (English defaults: up, degraded, down, unknown). */
  stateLabels?: Partial<Record<UptimeState, string>>
  /** Segment height: `sm` 16px, `md` 32px, `lg` 48px. Unknown values fall back to `md`. */
  size?: UptimeSize
  /** Replaces the generated summary text (visible and in the accessible name). */
  summary?: string
  /** Hide the visible summary line (the accessible name keeps it). */
  hideSummary?: boolean
  /** Draws at most this many segments: neighbours merge and show the worst state (down, degraded, unknown, up). The summary counts every check. Without it, neighbours merge only when the failures do not fit the width. */
  maxSegments?: number
  /** Shown when there are no segments. */
  emptyText?: string
  /** Number (and date) locale. Without it the `ConfigProvider` locale, else English. */
  locale?: string
  /** Replaces built-in text; the keys are the `chart.*` labels of `ConfigProvider`. */
  labels?: ChartLabels
  /** Value box on hover, tap and keyboard, instead of the native titles. */
  tooltip?: boolean
}

const props = withDefaults(defineProps<UptimeBarProps>(), { size: 'md', hideSummary: false })
const attrs = useAttrs()

useMountedCheck(
  () => {
    requireOneOf('UptimeBar', { label: props.label, 'aria-label': attrs['aria-label'], 'aria-labelledby': attrs['aria-labelledby'] }, 'The bar is an image with a text alternative and needs a name, e.g. `label="API checks, last 28 days"`.')
    if (!Array.isArray(props.segments)) violation('UptimeBar', 'requires-segments', 'requires `segments`, an array of `{ state, label? }`. An empty array shows the empty text.')
  },
  [() => props.segments],
)

const items = computed(() => (Array.isArray(props.segments) ? props.segments : []))
const { label: builtin, text: fill, plural, count: formatCount } = useChartText(props, () => props.labels)
const emptyLabel = computed(() => props.emptyText ?? builtin('noChecks'))
const names = computed<Record<UptimeState, string>>(() => {
  const out = Object.fromEntries(UPTIME_STATES.map((s) => [s, builtin(s)])) as Record<UptimeState, string>
  for (const s of UPTIME_STATES) {
    const custom = props.stateLabels?.[s]
    if (typeof custom === 'string' && custom.trim()) out[s] = custom
  }
  return out
})
const stateOf = (s: UptimeSegment): UptimeState => oneOf<UptimeState>(s?.state, UPTIME_STATES, 'unknown')
const segs = computed(() =>
  items.value.map((s) => {
    const state = stateOf(s)
    const text = s?.label ? `${s.label}: ${names.value[state]}` : names.value[state]
    return { state, text, cls: uptimeSegmentVariants({ state }) }
  }),
)
/** Worst first. */
const SEVERITY: readonly UptimeState[] = ['down', 'degraded', 'unknown', 'up']
const track = ref<HTMLElement | null>(null)
const width = useMeasuredWidth(track)
/** Most segments that fit: a failure needs 1px and so does each gap. The spare pixel covers a rounded width. */
const fitting = computed(() => (width.value - 1 > UPTIME_DENSE_AT ? width.value - 1 : Math.max(1, Math.floor(width.value / 2))))
const limit = computed(() => {
  const n = segs.value.length
  const asked = Math.floor(props.maxSegments ?? 0)
  const max = asked >= 1 ? Math.min(asked, n) : n
  if (!width.value) return max
  const failures = Math.min(max, counts.value.down + counts.value.degraded)
  const gaps = max <= UPTIME_DENSE_AT ? max - 1 : 0
  if (failures + gaps < width.value) return max
  return Math.min(max, gaps ? Math.max(1, Math.floor(width.value / 2)) : fitting.value)
})
const drawn = computed(() => {
  const n = segs.value.length
  const max = limit.value
  if (n <= max) return segs.value
  return Array.from({ length: max }, (_, k) => {
    const group = segs.value.slice(Math.floor((k * n) / max), Math.floor(((k + 1) * n) / max))
    const worst = group.reduce((a, b) => (SEVERITY.indexOf(b.state) < SEVERITY.indexOf(a.state) ? b : a))
    return group.length > 1 ? { ...worst, text: fill('bucketTitle', { title: worst.text, checks: plural('checks', group.length) }) } : worst
  })
})
const counts = computed(() => {
  const c: Record<UptimeState, number> = { up: 0, degraded: 0, down: 0, unknown: 0 }
  for (const s of segs.value) c[s.state]++
  return c
})
const generated = computed(() => `${plural('checks', segs.value.length)}: ${UPTIME_STATES.filter((s) => counts.value[s] > 0).map((s) => `${formatCount(counts.value[s])} ${names.value[s]}`).join(', ')}`)
const summaryText = computed(() => (props.summary?.trim() ? props.summary : generated.value))
const name = computed(() => (props.label ? `${props.label}: ${summaryText.value}` : summaryText.value))
const barClass = computed(() => uptimeBarVariants({ size: oneOf<UptimeSize>(props.size, UPTIME_SIZES, 'md'), gap: drawn.value.length <= UPTIME_DENSE_AT }))
</script>

<template>
  <div
    v-if="segs.length === 0"
    data-slot="uptime-bar"
    role="img"
    :aria-label="label ? `${label}: ${emptyLabel}` : emptyLabel"
    :class="cn('flex min-h-12 w-full items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground', $props.class)"
  >
    <span data-slot="uptime-bar-empty">{{ emptyLabel }}</span>
  </div>
  <div v-else data-slot="uptime-bar" :class="cn('flex w-full min-w-0 flex-col gap-1.5', $props.class)">
    <ChartTooltip :enabled="tooltip" :name="name">
      <div ref="track" data-slot="uptime-bar-track" role="img" :aria-label="name" :class="barClass">
        <span v-for="(s, i) in drawn" :key="i" data-slot="uptime-bar-segment" :data-state="s.state" :title="tooltip ? undefined : s.text" :data-tip="tooltip ? s.text : undefined" :class="s.cls" />
      </div>
    </ChartTooltip>
    <div v-if="!hideSummary" data-slot="uptime-bar-summary" class="text-xs text-muted-foreground tabular-nums">
      <slot name="summary" :total="segs.length" :counts="counts" :text="summaryText">{{ summaryText }}</slot>
    </div>
  </div>
</template>
