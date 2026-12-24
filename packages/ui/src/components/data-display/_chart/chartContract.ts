/**
 * Contract checks shared by the SVG charts. A chart is exposed as `role="img"`, which needs a name, and its data props
 * must have the documented shape (an empty array is fine: it renders the `emptyText` state).
 */
import { computed, useAttrs } from 'vue'
import { requireOneOf, violation } from '../../../lib/contract'
import { hasText, useMountedCheck } from '../_shared/contract'

const NAME_HINT = 'The chart is an image for assistive technology, so name what it shows, e.g. `label="Requests per day"`.'

/**
 * Name handling and checks for a chart. `check` runs the shape checks of the data props (call `violation` from it).
 * Returns the explicit name (`label` or `aria-label`), the `aria-labelledby` value and the remaining attributes, which
 * the chart binds to its wrapper so the name lands on the image and not on a generic wrapper.
 */
export function useChartContract(component: string, props: { label?: string }, check: () => void, sources: (() => unknown)[]) {
  const attrs = useAttrs()
  const explicitName = computed(() => (hasText(props.label) ? props.label : hasText(attrs['aria-label']) ? (attrs['aria-label'] as string) : undefined))
  const labelledby = computed(() => (hasText(attrs['aria-labelledby']) ? (attrs['aria-labelledby'] as string) : undefined))
  const rootAttrs = computed(() => {
    const { 'aria-label': _label, 'aria-labelledby': _by, ...rest } = attrs
    return rest
  })
  useMountedCheck(() => {
    requireOneOf(component, { label: props.label, 'aria-label': attrs['aria-label'], 'aria-labelledby': attrs['aria-labelledby'] }, NAME_HINT)
    check()
  }, sources)
  return { explicitName, labelledby, rootAttrs }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** `labels` + `series` of BarChart and LineChart. */
export function checkCategorySeries(component: string, labels: unknown, series: unknown): void {
  if (!Array.isArray(labels)) violation(component, 'requires-labels', 'requires `labels`, an array of category names (one per point), e.g. `["Mon", "Tue"]`. An empty array shows the empty state.')
  if (!Array.isArray(series)) {
    violation(component, 'requires-series', 'requires `series`, an array of `{ name, data }` objects. An empty array shows the empty state.')
    return
  }
  series.forEach((s: unknown, i: number) => {
    if (!isRecord(s) || !Array.isArray(s.data)) {
      violation(component, 'series-shape', `series ${i + 1} needs a \`data\` array of numbers: \`{ name: "Requests", data: [3, 5, 4] }\`.`)
    }
  })
}

/** `times` of LineChart: one readable instant per point, oldest first. */
export function checkTimes(component: string, times: unknown, labels: unknown, series: unknown, parse: (value: unknown) => number | null): void {
  if (!Array.isArray(times)) {
    violation(component, 'times-array', '`times` must be an array with one ISO 8601 string, epoch milliseconds value or Date per point.')
    return
  }
  if (Array.isArray(labels) && labels.length !== times.length) violation(component, 'times-length', `\`labels\` has ${labels.length} entries and \`times\` has ${times.length}. Give one of each per point, or leave \`labels\` out.`)
  if (Array.isArray(series)) {
    series.forEach((s: unknown, i: number) => {
      if (isRecord(s) && Array.isArray(s.data) && s.data.length !== times.length) violation(component, 'times-length', `series ${i + 1} has ${s.data.length} values and \`times\` has ${times.length}. Use NaN for a missing value.`)
    })
  }
  let last = -Infinity
  times.forEach((value: unknown, i: number) => {
    const t = parse(value)
    if (t === null) {
      violation(component, 'times-parse', `time ${i + 1} cannot be read. Use a Date, epoch milliseconds or an ISO 8601 string such as \`2026-03-01\` or \`2026-03-01T10:00:00Z\`.`)
      return
    }
    if (t < last) violation(component, 'times-order', `time ${i + 1} is earlier than the one before. Sort the points by time.`)
    last = t
  })
}
