<script setup lang="ts">
import { computed } from 'vue'
import { cn } from '../../../lib/cn'
import { focusRing } from '../../../lib/styles'
import { useChartText, type ChartLabels } from './useChartText'
/**
 * Internal visually hidden data table: the text alternative of an SVG chart (WCAG 1.1.1). Screen reader users can
 * read every value; the SVG itself is a single labelled image. Not part of the public API.
 */
export interface ChartDataTableSeries {
  name: string
  data: (number | null)[]
}

const props = defineProps<{
  caption: string
  /** Header of the first column (the category). */
  categoryHeader?: string
  categories: string[]
  series: ChartDataTableSeries[]
  format: (n: number) => string
  /** Optional formatter per series (same index as `series`); a missing entry falls back to `format`. */
  formats?: (((n: number) => string) | undefined)[]
  labels?: ChartLabels
  /** Show the table, in a scrolling region, instead of hiding it from sight. */
  visible?: boolean
  /** Which rows survive the cut of a long series. */
  keep?: 'first' | 'last'
}>()

/** Beyond this many rows the table is cut (a 10k-row table is no more usable than the chart itself). */
const MAX_ROWS = 200
const { label, text, count } = useChartText({}, () => props.labels)
/** Index of the first row drawn. */
const start = computed(() => (props.keep === 'last' ? Math.max(0, props.categories.length - MAX_ROWS) : 0))
const shown = computed(() => props.categories.slice(start.value, start.value + MAX_ROWS))
const title = computed(() => (props.categories.length > MAX_ROWS ? text(props.keep === 'last' ? 'truncatedLastCaption' : 'truncatedCaption', { caption: props.caption, shown: count(MAX_ROWS), total: count(props.categories.length) }) : props.caption))
</script>

<template>
  <!-- The wrapper, not the table, is sr-only: overflow clipping does not apply to table boxes, so a clipped table would still widen the page. -->
  <div
    data-slot="chart-data-table"
    :class="visible ? cn('max-h-64 w-full overflow-auto rounded-md border text-sm', focusRing) : 'sr-only'"
    :role="visible ? 'region' : undefined"
    :tabindex="visible ? 0 : undefined"
    :aria-label="visible ? title : undefined"
  >
    <table v-bind="visible ? { class: 'w-full tabular-nums [&_td]:border-t [&_td]:px-2 [&_td]:py-1 [&_th]:border-t [&_th]:px-2 [&_th]:py-1 [&_th]:text-start' } : {}">
      <caption v-bind="visible ? { class: 'px-2 py-1 text-start text-muted-foreground' } : {}">{{ title }}</caption>
      <thead>
        <tr>
          <th scope="col">{{ categoryHeader ?? label('category') }}</th>
          <th v-for="(s, i) in series" :key="i" scope="col">{{ s.name }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(c, ci) in shown" :key="ci">
          <th scope="row">{{ c }}</th>
          <td v-for="(s, si) in series" :key="si">{{ s.data[start + ci] === null || s.data[start + ci] === undefined ? label('notAvailable') : (formats?.[si] ?? format)(s.data[start + ci]!) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
