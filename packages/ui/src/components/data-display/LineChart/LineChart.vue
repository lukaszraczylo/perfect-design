<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import { cn } from '../../../lib/cn'
import { isDev } from '../../../lib/dev'
import type { BaseProps } from '../../../lib/types'
import { allIntegers, bandPath, isFiniteNumber, curveAreaPath, curvePath, extent, isolatedPoints, niceTicks, normalizeCurve, r2, runs, stackSeries, type Curve, type Point } from '../_chart/chartMath'
import {
  chartHeight, dimension, dropOverlappingLabels, edgeAnchor, estimateTextWidth, hasValues, labelStep, markerPath, normalizeSeries, scaleSafe, seriesMarker, truncateLabel,
  MARKER_SHAPES, type ChartSeries, type ChartSize, type MarkerShape,
} from '../_chart/chartKit'
import { toneClasses, type ToneClasses } from '../_chart/tones'
import { useChartText, type ChartLabels } from '../_chart/useChartText'
import { checkCategorySeries, checkTimes, useChartContract } from '../_chart/chartContract'
import ChartDataTable from '../_chart/ChartDataTable.vue'
import ChartLegend from '../_chart/ChartLegend.vue'
import ChartTooltip from '../_chart/ChartTooltip.vue'
import { nearestIndex, type ChartTipContent } from '../_chart/tooltip'
import { isolate } from '../_chart/chartText'
import { sampleIndices } from '../_chart/downsample'
import { useMeasuredWidth } from '../_chart/useMeasuredWidth'
import { useChartTime, type ChartTimeFormatter } from '../_chart/useChartTime'
import type { ChartTime } from '../_chart/timeScale'

export type LineChartSeries = ChartSeries & {
  /** In a stacked chart, `false` draws this series as a plain line at its own values (a comparison, a total). */
  stack?: boolean
}

export interface LineChartProps extends BaseProps {
  /** X-axis category labels, one per point. Required without `times`; with `times` they name the points in tooltips and the data table. */
  labels?: string[]
  /** Time of each point, oldest first: Date, epoch milliseconds or ISO 8601. Turns the x axis into a time axis. */
  times?: ChartTime[]
  /** IANA zone of the time axis. Without it the `ConfigProvider` zone, else UTC. */
  timeZone?: string
  /** Replaces the date text of ticks and tooltips on a time axis. */
  timeFormatter?: ChartTimeFormatter
  series: LineChartSeries[]
  /** `line` draws lines only, `area` adds a soft fill under each line. Without it, `area` decides. */
  variant?: 'line' | 'area'
  /** Soft fill under each line. Same as `variant="area"`. */
  area?: boolean
  /** With `variant="area"`, stacks the series: each band sits on the one before and the y axis fits the top band. Tooltips and the data table keep each series' own value. */
  stacked?: boolean
  /** How points are joined: straight segments, a monotone smooth curve (never overshoots the data) or steps that hold each value until the next point. */
  curve?: Curve
  /** Chart height when `height` is not set: 160 / 240 / 320. */
  size?: ChartSize
  /** Draws at most this many points per series, keeping the ends, the extremes of each stretch and the gaps. The summary and the data table still use all data. */
  maxPoints?: number
  /** `'auto'` shows dots when at most 60 points are drawn. */
  showDots?: boolean | 'auto'
  /** Marker shape. `series` gives each series its own shape (circle, square, diamond, triangle), a cue besides colour and dashes. */
  markerShape?: MarkerShape | 'series'
  /** Gridline style. Without it, `showGrid` decides (`horizontal` when on). `full` adds a vertical line per labelled x position. */
  grid?: 'none' | 'horizontal' | 'dashed' | 'full'
  showGrid?: boolean
  showAxis?: boolean
  /** Lower bound of the y axis. Without it the axis starts at the lowest tick below the data. Values below it are drawn on the bottom edge. */
  yMin?: number
  /** Upper bound of the y axis. Without it the axis ends at the highest tick above the data. Values above it are drawn on the top edge. */
  yMax?: number
  /** Axis ticks on whole numbers only. `'auto'` does this when every value is an integer (counts); `false` always allows fractional ticks. */
  integerTicks?: boolean | 'auto'
  /** `'auto'` shows the legend when there is more than one series. */
  showLegend?: boolean | 'auto'
  /** Formats axis ticks and tooltips. Defaults to compact (axis) / grouped (tooltip) numbers. */
  valueFormatter?: (n: number) => string
  /** Accessible label; defaults to an auto-generated summary. */
  label?: string
  /** Shown when there is nothing to plot. */
  emptyText?: string
  /** ViewBox width used until the container is measured. The chart then fills its container (1 unit = 1 CSS px). */
  width?: number
  /** ViewBox height. Overrides `size`. */
  height?: number
  /** Number (and date) locale. Without it the `ConfigProvider` locale, else English. */
  locale?: string
  /** `Intl.NumberFormat` options for every value the chart prints. A value formatter wins. */
  formatOptions?: Intl.NumberFormatOptions
  /** Replaces built-in text; the keys are the `chart.*` labels of `ConfigProvider`. */
  chartLabels?: ChartLabels
  /** Show the data table under the chart, for readers who want the exact values. */
  showTable?: boolean
  /** Which rows of a series longer than 200 points the data table keeps. */
  tableRows?: 'first' | 'last'
  /** Value box and crosshair on hover, tap and keyboard, instead of the native titles. */
  tooltip?: boolean
}

const props = withDefaults(defineProps<LineChartProps>(), {
  area: false,
  stacked: false,
  curve: 'linear',
  size: 'md',
  showDots: 'auto',
  markerShape: 'circle',
  showGrid: true,
  showAxis: true,
  integerTicks: 'auto',
  showLegend: 'auto',
  width: 480,
})

/** Shared position of the crosshair: epoch milliseconds on a time axis, else the category index. Needs `tooltip`. */
const cursor = defineModel<number | null>('cursor', { default: null })

const AUTO_DOT_LIMIT = 60
defineOptions({ inheritAttrs: false })
const timed = computed(() => props.times !== undefined && props.times !== null)
const { explicitName, labelledby, rootAttrs } = useChartContract(
  'LineChart',
  props,
  () => {
    checkCategorySeries('LineChart', timed.value ? (props.labels ?? []) : props.labels, props.series)
    if (timed.value) checkTimes('LineChart', props.times, props.labels, props.series, time.parse)
  },
  [() => props.labels, () => props.series, () => props.times],
)

const FONT = 12 // px of axis text (text-xs); label width estimates use the same size
/** Dash pattern per series index, so lines differ by more than colour (WCAG 1.4.1). */
const DASHES = ['', '6 4', '2 4', '8 3 2 3', '1 5'] as const
const rootEl = ref<HTMLElement | null>(null)
const measured = useMeasuredWidth(rootEl)
const W = computed(() => (measured.value > 0 ? measured.value : dimension(props.width, 480)))
const H = computed(() => chartHeight(props.size, props.height))
const areaOn = computed(() => (props.variant === 'area' ? true : props.variant === 'line' ? false : props.area))
const stackedOn = computed(() => props.stacked && areaOn.value)
let warnedStacked = false
watchEffect(() => {
  if (warnedStacked || !props.stacked || areaOn.value) return
  warnedStacked = true
  if (isDev()) console.warn('[perfect-design] LineChart: `stacked` has no effect without `variant="area"` (or `area`); the series are drawn as plain lines.')
})
const curve = computed(() => normalizeCurve(props.curve))
const gridMode = computed<'none' | 'horizontal' | 'dashed' | 'full'>(() => {
  const g = props.grid
  if (g === 'none' || g === 'horizontal' || g === 'dashed' || g === 'full') return g
  return props.showGrid ? 'horizontal' : 'none'
})
const perSeriesMarkers = computed(() => props.markerShape === 'series')
const markerFor = (si: number): MarkerShape =>
  perSeriesMarkers.value ? seriesMarker(si) : (MARKER_SHAPES as readonly string[]).includes(props.markerShape) ? (props.markerShape as MarkerShape) : 'circle'
const { locale, label, text, plural, number, axis } = useChartText(props, () => props.chartLabels)
const time = useChartTime(props, () => locale.value)
const emptyLabel = computed(() => props.emptyText ?? label('noData'))
/** Readable times with their input index, oldest first. `null` for a category axis. */
const timeline = computed(() => {
  if (!timed.value) return null
  const list = Array.isArray(props.times) ? props.times : []
  return list
    .map((value, i) => ({ i, t: time.parse(value) }))
    .filter((p): p is { i: number; t: number } => p.t !== null)
    .sort((a, b) => a.t - b.t)
})
const at = computed(() => timeline.value?.map((p) => p.t))
const precision = computed(() => time.precision(at.value ?? []))
const norm = computed(() => {
  const base = normalizeSeries(props.labels, props.series, (n) => text('seriesName', { n }))
  const order = timeline.value
  if (!order) return base
  return {
    count: order.length,
    categories: order.map(({ i, t }) => {
      const when = time.format(t, precision.value)
      return base.categories[i] ? `${base.categories[i]}, ${when}` : when
    }),
    series: base.series.map((s) => ({ ...s, data: order.map(({ i }) => s.data[i] ?? null) })),
  }
})
const empty = computed(() => norm.value.count === 0 || !hasValues(norm.value))
const fmtTip = (n: number) => (props.valueFormatter ?? number)(n)
const dotsOn = computed(() => (props.showDots === 'auto' ? Math.min(norm.value.count, props.maxPoints ?? Infinity) <= AUTO_DOT_LIMIT : !!props.showDots))

/** Series that join the stack, aligned with `norm.series` (normalizeSeries keeps every object entry in order). */
const stackFlags = computed(() => (Array.isArray(props.series) ? props.series : []).filter((s) => typeof s === 'object' && s !== null).map((s) => s.stack !== false))
const bands = computed(() => {
  if (!stackedOn.value) return []
  const flags = stackFlags.value
  const stacked = stackSeries(norm.value.series.filter((_, i) => flags[i]))
  let k = 0
  return norm.value.series.map((_, i) => (flags[i] ? stacked[k++]! : null))
})

const ticks = computed(() => {
  const values = stackedOn.value
    ? bands.value.flatMap((b, i) => (b ? [...b.lower, ...b.upper] : norm.value.series[i]!.data))
    : norm.value.series.flatMap((s) => s.data)
  const ext = extent(values)
  if (!ext) return [0, 1]
  const lo = isFiniteNumber(props.yMin) ? props.yMin : ext[0]
  const hi = isFiniteNumber(props.yMax) ? props.yMax : ext[1]
  const whole = props.integerTicks === 'auto' ? allIntegers([...values, props.yMin, props.yMax]) : !!props.integerTicks
  return niceTicks(lo, hi, 5, whole)
})

const fmtAxis = computed(() => props.valueFormatter ?? axis(ticks.value))

const layout = computed(() => {
  const w = W.value
  const h = H.value
  const axis = props.showAxis
  const left = axis ? Math.min(Math.max(...ticks.value.map((t) => estimateTextWidth(fmtAxis.value(t), FONT))) + 8, w * 0.4) : 6
  const x0 = left
  const x1 = Math.max(x0 + 1, w - (axis ? 12 : 6))
  const y0 = axis ? 10 : 6
  const y1 = Math.max(y0 + 1, h - (axis ? 22 : 6))
  return { x0, x1, y0, y1, inset: axis ? Math.min(10, (x1 - x0) / 4) : 0 }
})

/** Pixel of an instant; a zero span sits in the middle. */
const timeX = computed(() => {
  const { x0, x1, inset } = layout.value
  const first = at.value?.[0] ?? 0
  const span = (at.value?.at(-1) ?? 0) - first
  return (t: number) => (span > 0 ? x0 + inset + ((t - first) * (x1 - x0 - 2 * inset)) / span : (x0 + x1) / 2)
})

const sx = computed(() => {
  const { x0, x1, inset } = layout.value
  const n = norm.value.count
  const times = at.value
  if (times) return (i: number) => timeX.value(times[i]!)
  return (i: number) => (n === 1 ? (x0 + x1) / 2 : x0 + inset + (i * (x1 - x0 - 2 * inset)) / (n - 1))
})
const sy = computed(() => {
  const t = ticks.value
  const { y0, y1 } = layout.value
  const scale = scaleSafe(t[0]!, t[t.length - 1]!, y1, y0)
  const lo = t[0]!
  const hi = t[t.length - 1]!
  return (v: number) => scale(Math.min(hi, Math.max(lo, v)))
})

interface Line {
  name: string
  dash: string
  tone: ToneClasses
  d: string
  area: string
  marker: MarkerShape
  dots: { x: number; y: number; d: string; title: string }[]
}

const lines = computed<Line[]>(() => {
  const { categories } = norm.value
  const { y1 } = layout.value
  const baseY = Math.min(y1, Math.max(layout.value.y0, sy.value(0)))
  // Stacked bands share their points, taken from the top of the stack, so they stay aligned.
  const top0 = bands.value.findLast((b) => b)
  const shared = top0 ? sampleIndices(top0.upper, props.maxPoints, at.value) : null
  return norm.value.series.map((s, si) => {
    const keep = shared ?? sampleIndices(s.data, props.maxPoints, at.value)
    const band = bands.value[si]
    const top: (Point | null)[] | null = band ? band.upper.map((v, i) => ({ x: sx.value(i), y: sy.value(v) })) : null
    const all: (Point | null)[] = top ?? s.data.map((v, i) => (v === null ? null : { x: sx.value(i), y: sy.value(v) }))
    const pts = keep.map((i) => all[i]!)
    const hasSegment = runs(pts).some((r) => r.length > 1)
    const iso = new Set(isolatedPoints(pts))
    const marker = markerFor(si)
    const dots: Line['dots'] = []
    pts.forEach((p, k) => {
      const i = keep[k]!
      if (p && s.data[i] !== null && (dotsOn.value || iso.has(p))) {
        dots.push({ x: r2(p.x), y: r2(p.y), d: marker === 'circle' ? '' : markerPath(marker, r2(p.x), r2(p.y), 3), title: `${categories[i]}, ${s.name}: ${fmtTip(s.data[i]!)}` })
      }
    })
    return {
      name: s.name,
      dash: DASHES[si % DASHES.length]!,
      tone: toneClasses[s.tone],
      d: hasSegment ? curvePath(pts, curve.value) : '',
      area: band ? bandPath(pts as Point[], keep.map((i) => ({ x: sx.value(i), y: sy.value(band.lower[i]!) })), curve.value) : stackedOn.value ? '' : areaOn.value ? curveAreaPath(pts, baseY, curve.value) : '',
      marker,
      dots,
    }
  })
})

const gridLines = computed(() => {
  const { x0, x1 } = layout.value
  return ticks.value.map((t) => ({ t, y: r2(sy.value(t)), x1: x0, x2: x1, label: fmtAxis.value(t) }))
})

const xLabels = computed(() => {
  const { categories, count } = norm.value
  const { x0, x1, y1 } = layout.value
  const times = at.value
  if (times) {
    if (!times.length) return []
    const { ticks } = time.ticks({ min: times[0]!, max: times.at(-1)!, position: timeX.value, viewWidth: W.value, plotWidth: x1 - x0, fontPx: FONT })
    return ticks.map((tick, i) => ({ i, x: r2(tick.x), y: r2(y1 + 14), anchor: tick.anchor, text: tick.text, full: null }))
  }
  const slot = count > 1 ? (x1 - x0) / (count - 1) : x1 - x0
  const longest = Math.min(80, categories.reduce((m, c) => Math.max(m, estimateTextWidth(c, FONT)), 0)) + 6
  const step = labelStep(slot, longest)
  const maxChars = Math.max(3, Math.floor((slot * step) / (FONT * 0.58)))
  const out: { i: number; x: number; y: number; anchor: string; text: string; full: string | null }[] = []
  for (let i = 0; i < count; i += step) {
    const full = categories[i]!
    const text = truncateLabel(full, maxChars)
    const x = r2(sx.value(i))
    out.push({ i, x, y: r2(y1 + 14), anchor: edgeAnchor(x, text, W.value, FONT), text, full: text === full ? null : full })
  }
  return dropOverlappingLabels(out, FONT)
})

/** Vertical gridlines (`grid="full"`) at the x positions that carry a visible label. */
const verticalLines = computed(() => {
  if (gridMode.value !== 'full') return []
  const { y0, y1 } = layout.value
  return xLabels.value.map((l) => ({ i: l.i, x: l.x, y1: y0, y2: y1 }))
})

const summary = computed(() => {
  const { count, series } = norm.value
  const ext = extent(series.flatMap((s) => s.data))!
  const out = text('lineSummary', { chart: label('lineChart'), points: plural('points', count), series: plural('series', series.length), min: fmtTip(ext[0]), max: fmtTip(ext[1]) })
  const times = at.value
  return times?.length ? text('timeSummary', { summary: out, start: time.format(times[0]!, precision.value), end: time.format(times.at(-1)!, precision.value) }) : out
})
const legendItems = computed(() =>
  norm.value.series.map((s, i) => ({
    name: s.name,
    bg: toneClasses[s.tone].bg,
    stroke: toneClasses[s.tone].stroke,
    dash: DASHES[i % DASHES.length]!,
    ...(perSeriesMarkers.value && dotsOn.value ? { marker: markerFor(i), fill: toneClasses[s.tone].fill } : {}),
  })),
)
const positions = computed(() => (props.tooltip ? Array.from({ length: norm.value.count }, (_, i) => sx.value(i)) : []))
const active = computed(() => {
  const value = cursor.value
  const n = norm.value.count
  if (!props.tooltip || !isFiniteNumber(value) || !n) return null
  return at.value ? nearestIndex(at.value, value) : Math.max(0, Math.min(n - 1, Math.round(value)))
})
const pick = (i: number | null) => {
  cursor.value = i === null ? null : at.value ? at.value[i]! : i
}
function tipContent(i: number): ChartTipContent {
  const { categories, series } = norm.value
  let top: number | undefined
  const rows = series.map((s, si) => {
    const v = s.data[i]
    const drawnAt = bands.value[si]?.upper[i] ?? v
    if (typeof drawnAt === 'number') top = Math.min(top ?? Infinity, sy.value(drawnAt))
    return { name: s.name, value: typeof v === 'number' ? fmtTip(v) : label('notAvailable'), swatch: toneClasses[s.tone].bg }
  })
  return { title: categories[i] ?? '', rows, at: top ?? layout.value.y0 }
}
const cursorX = computed(() => (active.value === null ? null : r2(sx.value(active.value))))
const tableCaption = computed(() => text('dataCaption', { name: explicitName.value || label('lineChart') }))
const legendVisible = computed(() => (props.showLegend === 'auto' ? norm.value.series.length > 1 : !!props.showLegend))
</script>

<template>
  <div
    v-if="empty"
    v-bind="rootAttrs"
    data-slot="line-chart"
    role="img"
    :aria-label="explicitName || emptyLabel"
    :aria-labelledby="labelledby"
    :class="cn('flex min-h-32 w-full items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground', $props.class)"
  >
    <span data-slot="line-chart-empty">{{ emptyLabel }}</span>
  </div>
  <div v-else ref="rootEl" v-bind="rootAttrs" data-slot="line-chart" :class="cn('flex w-full flex-col gap-2', $props.class)">
    <ChartTooltip :enabled="tooltip" :name="explicitName || summary" :view-width="W" :positions="positions" :index="active" :content="tipContent" @pick="pick">
      <svg
        data-slot="line-chart-svg"
        role="img"
        :aria-label="explicitName || summary"
        :aria-labelledby="labelledby"
        :viewBox="`0 0 ${W} ${H}`"
        class="h-auto w-full [direction:ltr]"
      >
        <g v-if="gridMode !== 'none'" data-slot="line-chart-grid" :data-grid="gridMode === 'horizontal' ? undefined : gridMode">
          <line
            v-for="g in gridLines"
            :key="g.t"
            :x1="g.x1" :x2="g.x2" :y1="g.y" :y2="g.y"
            class="stroke-border"
            stroke-width="1"
            :stroke-dasharray="gridMode === 'dashed' ? '3 4' : undefined"
          />
          <line
            v-for="v in verticalLines"
            :key="`v${v.i}`"
            data-slot="line-chart-grid-vertical"
            :x1="v.x" :x2="v.x" :y1="v.y1" :y2="v.y2"
            class="stroke-border"
            stroke-width="1"
          />
        </g>
        <g v-if="showAxis" data-slot="line-chart-axis" class="fill-muted-foreground text-xs tabular-nums">
          <text
            v-for="g in gridLines"
            :key="g.t"
            data-slot="line-chart-tick"
            :x="r2(g.x1 - 6)" :y="g.y" text-anchor="end" dominant-baseline="middle"
          >{{ g.label }}</text>
          <text
            v-for="l in xLabels"
            :key="`x${l.i}`"
            data-slot="line-chart-category"
            :x="l.x" :y="l.y" :text-anchor="l.anchor" dominant-baseline="middle"
          >{{ isolate(l.text) }}<title v-if="l.full">{{ l.full }}</title></text>
        </g>
        <line v-for="x in cursorX === null ? [] : [cursorX]" :key="'cursor'" data-slot="line-chart-cursor" :x1="x" :x2="x" :y1="layout.y0" :y2="layout.y1" class="stroke-muted-foreground forced-colors:stroke-[CanvasText]" stroke-width="1" />
        <g v-for="(ln, si) in lines" :key="si" data-slot="line-chart-series" :data-series="si">
          <path v-if="ln.area" data-slot="line-chart-area" :d="ln.area" :class="[ln.tone.fillSoft, 'stroke-none']" />
          <path
            v-if="ln.d"
            data-slot="line-chart-line"
            :d="ln.d"
            fill="none"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            :stroke-dasharray="ln.dash || undefined"
            :class="ln.tone.stroke"
          />
          <template v-for="(p, di) in ln.dots" :key="di">
            <circle
              v-if="ln.marker === 'circle'"
              data-slot="line-chart-dot"
              :cx="p.x" :cy="p.y" r="3"
              stroke-width="1.5"
              :class="[ln.tone.fill, 'stroke-background']"
            ><title v-if="!tooltip">{{ p.title }}</title></circle>
            <path
              v-else
              data-slot="line-chart-dot"
              :data-marker="ln.marker"
              :d="p.d"
              stroke-width="1.5"
              stroke-linejoin="round"
              :class="[ln.tone.fill, 'stroke-background']"
            ><title v-if="!tooltip">{{ p.title }}</title></path>
          </template>
        </g>
      </svg>
    </ChartTooltip>
    <ChartLegend v-if="legendVisible" data-slot="line-chart-legend" :items="legendItems" />
    <ChartDataTable :visible="showTable" :category-header="timed ? label('time') : undefined" :keep="tableRows" :caption="tableCaption" :categories="norm.categories" :series="norm.series" :format="fmtTip" :labels="chartLabels" />
  </div>
</template>
