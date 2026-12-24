import { ref } from 'vue'
import type { ComponentDoc } from '../../../docs-types'

const TONE = "'chart-1' | 'chart-2' | 'chart-3' | 'chart-4' | 'chart-5' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'muted'"

const trafficScript = `const hours = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0') + ':00')
const wave = (base: number, swing: number, shift: number) => hours.map((_, h) => Math.round(base + swing * Math.sin(((h + shift) / 24) * Math.PI * 2)))
const traffic = [
  { name: 'Model A', data: wave(420, 160, 0) },
  { name: 'Model B', data: wave(300, 110, 5) },
  { name: 'Model C', data: wave(210, 80, 9) },
  { name: 'Model D', data: wave(140, 50, 14) },
  { name: 'Model E', data: wave(70, 30, 18) },
]
const previous = hours.map((_, h) => traffic.reduce((sum, s) => sum + s.data[h], 0) - 120 + (h % 5) * 18)`
const trafficState = () => {
  const hours = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`)
  const wave = (base: number, swing: number, shift: number) => hours.map((_, h) => Math.round(base + swing * Math.sin(((h + shift) / 24) * Math.PI * 2)))
  const traffic = [
    { name: 'Model A', data: wave(420, 160, 0) },
    { name: 'Model B', data: wave(300, 110, 5) },
    { name: 'Model C', data: wave(210, 80, 9) },
    { name: 'Model D', data: wave(140, 50, 14) },
    { name: 'Model E', data: wave(70, 30, 18) },
  ]
  const previous = hours.map((_, h) => traffic.reduce((sum, s) => sum + s.data[h]!, 0) - 120 + (h % 5) * 18)
  return { hours, traffic, previous }
}

const doc: ComponentDoc = {
  name: 'LineChart',
  group: 'data-display',
  subgroup: 'Charts',
  summary: 'Dependency-free SVG line chart with multiple series, nice y ticks, linear, smooth or step curves, optional area fill and markers, grid styles, gaps for missing values and tooltips on dots.',
  description:
    'With `times` the x axis is a time axis: points sit at their true position and ticks fall on round seconds to years in `timeZone` (UTC unless set). Use `LineChart` for trends over an ordered axis (time, steps). Pass `labels` (x categories) and `series` (`{ name, data, tone? }`). The y domain is the nice-tick extent of the data. NaN / Infinity values break the line into separate segments; a point with no neighbours is drawn as a dot even when `showDots` is false. `curve` joins points with straight segments, a smooth curve that never overshoots the data, or steps that hold each value until the next point. Dots are on automatically up to 60 points (`showDots="auto"`); each dot has a native `<title>` tooltip. Crowded x labels are thinned. Renders 10,000 points quickly (dots stay off by default). Use `Sparkline` for tiny inline trends and `BarChart` for category comparison. Size with `class`; `width`/`height` set the viewBox proportions.',
  status: 'stable',
  props: [
    { name: 'labels', type: 'string[]', description: 'X-axis category labels, one per point. Required without `times`. With `times` they name the points in tooltips and the data table, beside the time; the axis shows times.' },
    { name: 'times', type: '(Date | number | string)[]', description: 'Time of each point, oldest first: Date, epoch milliseconds or ISO 8601. Turns the x axis into a time axis: points sit at their true position and ticks fall on round steps. A date without time is that calendar day in every zone; a time without offset is wall time in `timeZone`.' },
    { name: 'series', type: `{ name: string; data: (number | null)[]; tone?: ${TONE}; stack?: boolean }[]`, required: true, description: 'One line per entry. More than 5 series cycle through chart-1..5. A `null` in `data` is a missing value.' },
    { name: 'variant', type: "'line' | 'area'", default: "'line'", description: 'Lines only, or lines with a soft fill under each. When omitted, the `area` boolean decides.' },
    { name: 'area', type: 'boolean', default: 'false', description: 'Soft fill under each line. Same as `variant="area"`; `variant` wins when both are set.' },
    { name: 'stacked', type: 'boolean', default: 'false', description: 'With `variant="area"` (or `area`), stacks the series: each band sits on top of the one before and the y axis fits the top band. Null and missing points count as 0, so a band never breaks. Tooltips and the data table keep each series\' own value. A series with `stack: false` stays a plain line at its own values (a comparison, a total). Without the area variant it has no effect, and development builds log a one-time `console.warn`. Negative values are not supported when stacked: bands assume non-negative data, so a negative value makes bands overlap.' },
    { name: 'curve', type: "'linear' | 'smooth' | 'step'", default: "'linear'", description: 'How points are joined. `smooth` is a monotone curve (it never dips below the lowest or above the highest neighbour); `step` holds each value until the next point. Gaps still break the line. The area follows the curve.' },
    { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: 'Chart height when `height` is not set: 160 / 240 / 320 viewBox units.' },
    { name: 'showDots', type: "boolean | 'auto'", default: "'auto'", description: '`auto` draws dots when there are at most 60 points.' },
    { name: 'markerShape', type: "'circle' | 'square' | 'diamond' | 'triangle' | 'series'", default: "'circle'", description: 'Shape of the point markers. `series` gives each series its own shape (circle, square, diamond, triangle), which the legend repeats, so series differ by shape and dash pattern as well as colour. Markers still follow `showDots`.' },
    { name: 'grid', type: "'none' | 'horizontal' | 'dashed' | 'full'", description: 'Gridline style: `horizontal` solid lines at each y tick, `dashed` dashed ones, `full` horizontal lines plus a vertical line at each labelled x position, `none` no lines. When omitted, `showGrid` decides (`horizontal` when on).' },
    { name: 'showGrid', type: 'boolean', default: 'true', description: 'Horizontal gridlines at each y tick.' },
    { name: 'showAxis', type: 'boolean', default: 'true', description: 'Y tick labels and x labels.' },
    { name: 'integerTicks', type: "boolean | 'auto'", default: "'auto'", description: 'Value axis ticks on whole numbers only. `auto` does this when every value is an integer (counts, so no 0.5 tick); `true` forces it; `false` always allows fractional ticks.' },
    { name: 'yMin', type: 'number', description: 'Lower bound of the y axis, rounded down to a tick. Without it the axis starts below the lowest value, which makes a narrow series look like a large swing. Values below it are drawn on the bottom edge. Non-finite values are ignored.' },
    { name: 'yMax', type: 'number', description: 'Upper bound of the y axis, rounded up to a tick. Values above it are drawn on the top edge. Non-finite values are ignored.' },
    { name: 'showLegend', type: "boolean | 'auto'", default: "'auto'", description: 'Legend of series swatches; `auto` shows it for more than one series.' },
    { name: 'valueFormatter', type: '(n: number) => string', description: 'Formats y ticks and tooltips.' },
    { name: 'label', type: 'string', description: 'Accessible name of the chart image. Required (or pass `aria-label` / `aria-labelledby`); an auto-generated summary ("Line chart: 12 points per series, 2 series, values from 1 to 9") is only the fallback when strict mode is off.' },
    { name: 'emptyText', type: 'string', default: "'No data'", description: 'Shown (as role="img") when there is nothing to plot.' },
    { name: 'width', type: 'number', default: '480', description: 'ViewBox width used until the container is measured. The chart then fills its container (1 unit = 1 CSS px), so axis text keeps its real size at 320px.' },
    { name: 'height', type: 'number', description: 'ViewBox height. Overrides `size` (default height 240).' },
    { name: 'locale', type: 'string', description: 'Number and date locale, for example `de-DE`. Default: the `ConfigProvider` locale, else English.' },
    { name: 'formatOptions', type: 'Intl.NumberFormatOptions', description: 'Options for every number the chart prints, for example `{ style: "currency", currency: "USD" }`. A value formatter wins.' },
    { name: 'chartLabels', type: 'ChartLabels', description: 'Replaces built-in text. Keys are the `chart.*` labels that `ConfigProvider` also accepts.' },
    { name: 'timeZone', type: 'string', default: "'UTC'", description: 'IANA zone of the time axis, for example `Europe/Warsaw`. Without it the `ConfigProvider` zone, else UTC, never the device zone, so server and client agree.' },
    { name: 'timeFormatter', type: '(time: Date, context: { kind: "tick" | "tooltip"; unit; locale; timeZone }) => string', description: 'Replaces the date text of ticks and of tooltips, the summary and the data table on a time axis. Format in `context.timeZone`.' },
    { name: 'maxPoints', type: 'number', description: 'Draw at most this many points per series, keeping the ends, the extremes of each stretch and the gaps. The summary and the data table use all data.' },
    { name: 'showTable', type: 'boolean', default: "false", description: 'Show the data table under the chart, in a scrolling region.' },
    { name: 'tableRows', type: '\'first\' | \'last\'', default: "'first'", description: 'Which rows the data table keeps when there are more than 200. Use `last` for time series.' },
    { name: 'tooltip', type: 'boolean', default: 'false', description: 'Value box and crosshair for all series on hover, tap and keyboard (arrows, Home, End, Escape). It replaces the native titles and makes the plot focusable.' },
    { name: 'cursor', type: 'number | null', default: 'null', description: '`v-model:cursor`: epoch milliseconds on a time axis, else the category index. Bind one ref to several charts to keep them in step. Needs `tooltip`.' },
    { name: 'class', type: 'string | object | array', description: 'Merged last with tailwind-merge onto the root element.' },
  ],
  emits: [{ name: 'update:cursor', payload: 'number | null', description: 'The crosshair moved (`v-model:cursor`). Needs `tooltip`.' }],
  examples: [
    {
      title: 'Time axis',
      description: 'Uneven sample readings: the gap between points is the gap in time, and the date shows where the axis crosses midnight. A missing value stays a gap.',
      code: `<LineChart
  label="Sample data: queue length overnight"
  time-zone="Europe/Warsaw"
  :times="['2026-03-01T20:00', '2026-03-01T21:00', '2026-03-01T23:30', '2026-03-02T00:00', '2026-03-02T04:00']"
  :series="[{ name: 'Sample queue', data: [4, 9, NaN, 6, 2] }]"
/>`,
    },
    {
      title: 'Time axis with calendar days and named points',
      description: 'Date-only strings are calendar days and never shift with the zone. `labels` name points in tooltips and the data table. Sample data.',
      code: `<LineChart
  label="Sample data: stock level by day"
  :times="['2026-01-05', '2026-02-02', '2026-02-09', '2026-04-06']"
  :labels="['Opening count', '', 'Restock', '']"
  :series="[{ name: 'Sample stock', data: [40, 22, 75, 31] }]"
  show-table
/>`,
    },
    {
      title: 'Time formatter',
      description: 'One function writes ticks and tooltips. Format in the zone it is given. Sample data.',
      code: `<LineChart
  label="Sample data: weekly totals"
  time-zone="Asia/Tokyo"
  :times="['2026-03-02', '2026-03-09', '2026-03-16']"
  :series="[{ name: 'Sample total', data: [12, 18, 15] }]"
  :time-formatter="(time, { timeZone }) => new Intl.DateTimeFormat('en', { timeZone, month: 'numeric', day: 'numeric' }).format(time)"
/>`,
    },
    {
      title: 'Minimal',
      description: 'Sample data.',
      code: `<LineChart class="max-w-md" label="Sample data: line chart" :labels="['Jan', 'Feb', 'Mar', 'Apr', 'May']" :series="[{ name: 'Series A', data: [120, 180, 150, 240, 310] }]" />`,
    },
    {
      title: 'Fixed y domain',
      description: 'A narrow series (172.0 to 172.6) on the default axis fills the whole height; `yMin` and `yMax` show it against a wider scale. Sample data.',
      code: `<div class="grid gap-6 md:grid-cols-2">
  <LineChart label="Sample data: automatic domain" :labels="['a', 'b', 'c', 'd']" :series="[{ name: 'Reading', data: [172.0, 172.6, 172.2, 172.4] }]" />
  <LineChart label="Sample data: domain 150 to 200" :y-min="150" :y-max="200" :labels="['a', 'b', 'c', 'd']" :series="[{ name: 'Reading', data: [172.0, 172.6, 172.2, 172.4] }]" />
</div>`,
    },
    {
      title: 'Whole-number ticks and edge labels',
      description: 'Integer data gets whole-number ticks; the first and last x labels are anchored so they are never cut off. Sample data.',
      code: `<LineChart class="max-w-md" label="Sample data: queue length" :labels="['13:00:00', '13:00:05', '13:00:10']" :series="[{ name: 'Queued', data: [0, 2, 1] }]" />`,
    },
    {
      title: 'Multi-series with area and gaps',
      description: 'A missing value (NaN) breaks the line; the legend is added automatically and each series gets its own dash pattern. Sample data.',
      code: `<LineChart
  area
  label="Sample data: two series"
  :labels="['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']"
  :series="[
    { name: 'Requests', data: [320, 410, 380, 520, 470, 300, 280] },
    { name: 'Errors', data: [12, 18, Number.NaN, 30, 22, 9, 7], tone: 'danger' },
  ]"
  :value-formatter="(n) => n.toLocaleString()"
/>`,
    },
    {
      title: 'Curve: linear, smooth, step',
      description: 'Same sample data joined three ways. Use `step` for values that hold until the next reading (a setting, a price), `smooth` for a continuous measurement.',
      code: `<div class="grid gap-6 md:grid-cols-3">
  <LineChart curve="linear" size="sm" label="Sample data: straight segments" :labels="['A', 'B', 'C', 'D', 'E']" :series="[{ name: 'Series', data: [3, 8, 4, 9, 5] }]" />
  <LineChart curve="smooth" size="sm" label="Sample data: smooth curve" :labels="['A', 'B', 'C', 'D', 'E']" :series="[{ name: 'Series', data: [3, 8, 4, 9, 5] }]" />
  <LineChart curve="step" size="sm" label="Sample data: steps" :labels="['A', 'B', 'C', 'D', 'E']" :series="[{ name: 'Series', data: [3, 8, 4, 9, 5] }]" />
</div>`,
    },
    {
      title: 'Variant: line and area',
      description: 'Area fill follows the chosen curve. Sample data.',
      code: `<div class="grid gap-6 md:grid-cols-2">
  <LineChart variant="line" size="sm" label="Sample data: line" :labels="['A', 'B', 'C', 'D', 'E']" :series="[{ name: 'Series', data: [3, 8, 4, 9, 5] }]" />
  <LineChart variant="area" curve="smooth" size="sm" label="Sample data: smooth area" :labels="['A', 'B', 'C', 'D', 'E']" :series="[{ name: 'Series', data: [3, 8, 4, 9, 5] }]" />
</div>`,
    },
    {
      title: 'Marker shape',
      description: 'One shape for all series, or `series` so each line has its own shape. The legend repeats the shapes. Sample data.',
      code: `<div class="grid gap-6 md:grid-cols-2">
  <LineChart marker-shape="diamond" size="sm" label="Sample data: diamond markers" :labels="['A', 'B', 'C', 'D']" :series="[{ name: 'Series', data: [3, 8, 4, 9] }]" />
  <LineChart marker-shape="series" size="sm" label="Sample data: a shape per series" :labels="['A', 'B', 'C', 'D']" :series="[{ name: 'Series A', data: [3, 8, 4, 9] }, { name: 'Series B', data: [6, 5, 7, 2] }, { name: 'Series C', data: [1, 3, 2, 4] }]" />
</div>`,
    },
    {
      title: 'Grid: none, horizontal, dashed, full',
      description: 'Gallery of the grid styles. `full` adds a vertical line at each labelled x position.',
      code: `<div class="grid gap-6 sm:grid-cols-2">
  <LineChart grid="none" size="sm" label="Sample data: no grid" :labels="['A', 'B', 'C', 'D']" :series="[{ name: 'Series', data: [3, 8, 4, 9] }]" />
  <LineChart grid="horizontal" size="sm" label="Sample data: horizontal grid" :labels="['A', 'B', 'C', 'D']" :series="[{ name: 'Series', data: [3, 8, 4, 9] }]" />
  <LineChart grid="dashed" size="sm" label="Sample data: dashed grid" :labels="['A', 'B', 'C', 'D']" :series="[{ name: 'Series', data: [3, 8, 4, 9] }]" />
  <LineChart grid="full" size="sm" label="Sample data: full grid" :labels="['A', 'B', 'C', 'D']" :series="[{ name: 'Series', data: [3, 8, 4, 9] }]" />
</div>`,
    },
    {
      title: 'Size',
      description: 'Heights 160, 240 and 320. Sample data.',
      code: `<div class="grid gap-6 md:grid-cols-3">
  <LineChart size="sm" label="Sample data: small" :labels="['A', 'B', 'C', 'D']" :series="[{ name: 'Series', data: [3, 8, 4, 9] }]" />
  <LineChart size="md" label="Sample data: medium" :labels="['A', 'B', 'C', 'D']" :series="[{ name: 'Series', data: [3, 8, 4, 9] }]" />
  <LineChart size="lg" label="Sample data: large" :labels="['A', 'B', 'C', 'D']" :series="[{ name: 'Series', data: [3, 8, 4, 9] }]" />
</div>`,
    },
    {
      title: 'Traffic by top models (stacked)',
      description: 'Five series over 24 hourly points. Each band sits on the one below, the axis fits the top band, and each tooltip names the series\' own value. Sample data.',
      script: trafficScript,
      code: `<LineChart variant="area" stacked label="Sample data: requests per hour by model" :labels="hours" :series="traffic" />`,
      state: trafficState,
    },
    {
      title: 'With previous period',
      description: 'A series with `stack: false` is drawn as a dashed line at its own values over the stacked bands. Sample data.',
      script: trafficScript,
      code: `<LineChart
  variant="area"
  stacked
  label="Sample data: requests per hour by model against the previous day"
  :labels="hours"
  :series="[...traffic, { name: 'Previous day', data: previous, tone: 'muted', stack: false }]"
/>`,
      state: trafficState,
    },
    {
      title: 'Latency p50 and p95',
      description: 'Two unstacked lines on one axis. The values are not parts of a whole, so they are never stacked. Sample data.',
      code: `<LineChart
  class="max-w-lg"
  label="Sample data: latency percentiles"
  :labels="['00:00', '04:00', '08:00', '12:00', '16:00', '20:00']"
  :series="[
    { name: 'p50', data: [180, 170, 210, 260, 240, 200] },
    { name: 'p95', data: [620, 590, 780, 1010, 940, 700], tone: 'warning' },
  ]"
  :value-formatter="(n) => n + ' ms'"
/>`,
    },
    {
      title: 'Sparse data with gaps',
      description: 'In a stacked chart a missing value counts as 0 (the band narrows to nothing and stays closed); in a line chart it breaks the line. Sample data.',
      code: `<div class="grid gap-6 md:grid-cols-2">
  <LineChart variant="area" stacked size="sm" label="Sample data: stacked with missing readings" :labels="['A', 'B', 'C', 'D', 'E']" :series="[{ name: 'Series A', data: [4, null, 6, 5, null] }, { name: 'Series B', data: [3, 4, null, 2, 5] }]" />
  <LineChart size="sm" label="Sample data: lines with missing readings" :labels="['A', 'B', 'C', 'D', 'E']" :series="[{ name: 'Series A', data: [4, null, 6, 5, null] }, { name: 'Series B', data: [3, 4, null, 2, 5] }]" />
</div>`,
    },
    {
      title: 'Stacked in dark mode',
      description: 'Bands use the chart tokens, so they keep contrast on a dark surface. Sample data.',
      script: trafficScript,
      code: `<div class="dark rounded-lg bg-background p-4 text-foreground">
  <LineChart variant="area" stacked curve="smooth" label="Sample data: requests per hour by model, dark" :labels="hours" :series="traffic" />
</div>`,
      state: trafficState,
    },
    {
      title: 'Empty state',
      code: `<LineChart label="Collected metrics" :labels="[]" :series="[]" empty-text="No metrics collected" class="max-w-md" />`,
    },
    {
      title: 'Locale and number format',
      description: 'German number format with two replaced strings. All data is sample data.',
      code: `<LineChart
  label="Sample cost trend"
  :labels="['Jan', 'Feb', 'Mar']"
  :series="[{ name: 'Sample cost', data: [1200.5, 1800, 1500] }]"
  locale="de-DE"
  :format-options="{ style: 'currency', currency: 'EUR' }"
  :chartLabels="{ noData: 'Keine Daten' }"
/>`,
    },
    {
      title: 'Downsampling',
      description: 'Six sample values drawn with at most four points.',
      code: `<LineChart
  label="Sample dense series"
  :labels="['1', '2', '3', '4', '5', '6']"
  :series="[{ name: 'Sample', data: [3, 9, 4, 1, 8, 5] }]"
  :max-points="4"
/>`,
    },
    {
      title: 'With the data table',
      description: 'Sample values, printed under the chart.',
      code: `<LineChart
  label="Sample chart with its table"
  :labels="['Jan', 'Feb', 'Mar']"
  :series="[{ name: 'Sample cost', data: [1200, 1800, 1500] }]"
  show-table
/>`,
    },
    {
      title: 'Long series in the table',
      description: 'For more than 200 points, `tableRows="last"` keeps the newest rows.',
      code: `<LineChart
  label="Sample series"
  :labels="['Jan', 'Feb', 'Mar']"
  :series="[{ name: 'Sample cost', data: [1200, 1800, 1500] }]"
  table-rows="last"
/>`,
    },
    {
      title: 'Synchronised crosshair',
      description: 'One `cursor` ref bound to two charts. Hover, tap or use the arrow keys on either.',
      code: `<div class="flex flex-col gap-4">
  <LineChart v-model:cursor="cursor" tooltip label="Sample requests" :labels="['Mon', 'Tue', 'Wed']" :series="[{ name: 'Requests', data: [12, 18, 15] }]" />
  <LineChart v-model:cursor="cursor" tooltip label="Sample errors" :labels="['Mon', 'Tue', 'Wed']" :series="[{ name: 'Errors', data: [1, 4, 2] }]" />
</div>`,
      state: () => ({ cursor: ref<number | null>(null) }),
      script: `const cursor = ref<number | null>(null)`,
    },
  ],
  a11y: [
    'With `tooltip`, the plot is one tab stop: arrow keys, Home and End move the value box, Escape closes it, and one polite status region reads it. A chart that only follows a shared cursor does not announce.',
    'On a time axis tooltips, the summary and the data table give the full date of each point, with the zone name where a clock time happens twice. Axis labels thin out to coarser round steps instead of overlapping.',
    'The chart is `<svg role="img">` with an automatic `aria-label` (points, series, value range); override with `label`.',
    'Dots carry native `<title>` tooltips: "Label, Series: value". Isolated points are always drawn so no data is invisible.',
    'A visually hidden data table (caption, one row per point, one column per series) follows the chart, so every value is readable as text. It is cut at 200 rows.',
    'Series differ by dash pattern as well as colour (solid, dashed, dotted, dash-dot); the legend draws the same line sample. Axis text is 12px with tabular figures and the SVG is sized to its container, so labels stay legible at 320px.',
    'The empty state is a `role="img"` element labelled with `emptyText`.',
    'The HTML legend names every series so colour is not the only identifier.',
    'Variants change only the drawing: `curve`, `variant`, `grid` and `size` leave the image name, the tooltips and the hidden data table identical. `markerShape="series"` adds a third cue (shape) next to colour and dash pattern, and the legend repeats it.',
  ],
  related: ['Sparkline', 'BarChart', 'DonutChart', 'Heatmap'],
  requires: [
    'Throws a ContractError when `times` is not an array, its length differs from `labels` or from a series `data`, an entry cannot be read, or the entries are not sorted oldest first.',
    'Throws a ContractError when there is no `label` (or `aria-label` / `aria-labelledby`).',
    'Throws a ContractError when `labels` is not an array (and there is no `times`), `series` is not an array, or a series has no `data` array. Empty arrays are valid and show `emptyText`.',
  ],
  llmNotes: [
    'Use `tooltip` when readers need single values from a long series; share one `v-model:cursor` ref across charts that share an x axis.',
    'Use `labels` for the x axis and `series[].data` for y values (same index).',
    'Pass `null` in `series[].data` for a missing reading. Do not replace it with 0.',
    'When the x values are moments, pass `times` instead of preformatted `labels`: gaps and uneven sampling are then drawn to scale. Do not format dates yourself.',
    'Set `timeZone` (or a `ConfigProvider` `timeZone`) to the zone readers think in; without it the axis is UTC.',
    'Use NaN (or a non-finite number) for missing points: the line breaks instead of interpolating.',
    'Provide `valueFormatter` for units and a `label` that states the takeaway.',
    'Large series: leave `showDots` on `auto` (off above 60 points).',
    'Use `stacked` with `variant="area"` only for parts of a whole (requests by model). Never stack independent measures such as p50 and p95.',
    'Do not stack negative values: `stacked` assumes non-negative data and bands overlap otherwise.',
    'Put a total or a previous period in a stacked chart as a series with `stack: false`.',
    'Use Sparkline, not LineChart, for tiny inline trends.',
    'Use `curve="step"` for values that hold between readings and `curve="smooth"` only for continuous measurements; never smooth counts that jump.',
    'Prefer `variant="area"` over the `area` boolean in new code. Use `markerShape="series"` when several series share a chart and must be told apart without colour.',
    'Use `locale` and `formatOptions` for numbers; translate built-in text with `chartLabels` or `ConfigProvider` `chart.*` keys, never by wrapping the component.',
    'Set `maxPoints` for long series (more than about 1000 points); the data table still lists the first rows of the full data.',
    'Turn on `showTable` when readers need exact values; do not build a second table from the same data.',
    'Set `tableRows="last"` for time series longer than 200 points.',
  ],
  replaces: ['Chart.js line charts', 'recharts/vue-chartjs line usage in dashboards'],
}
export default doc
