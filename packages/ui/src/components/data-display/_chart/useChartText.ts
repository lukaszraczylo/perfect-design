/**
 * Built-in text, numbers and dates of the charts. Text comes from `chart.<key>` labels of a ConfigProvider, then the
 * component's labels prop; locale from the `locale` prop, then the provider. Without either the output is English.
 */
import { computed } from 'vue'
import { fillTemplate, mergeLabels, pluralKeys, pluralText } from '../../../lib/plural'
import { useConfig, useConfigLabels } from '../../layout/ConfigProvider/config'
import { formatCompact, formatNumber, tickFormatter } from './chartMath'

export const CHART_LABELS = {
  noData: 'No data',
  loading: 'Loading chart',
  notAvailable: 'n/a',
  noValue: 'no data',
  none: 'none',
  category: 'Category',
  time: 'Time',
  timeSummary: '{summary}, from {start} to {end}',
  timeTrend: '{slope} per {unit} (R squared {fit})',
  value: 'Value',
  seriesName: 'Series {n}',
  dataCaption: '{name}: data',
  truncatedCaption: '{caption} (first {shown} of {total} rows)',
  truncatedLastCaption: '{caption} (last {shown} of {total} rows)',
  bucketTitle: '{title} (worst of {checks})',
  barChart: 'Bar chart',
  barSummary: '{chart}: {categories}, {series}, values from {min} to {max}',
  categories: '{count} categories',
  categoriesOne: '{count} category',
  series: '{count} series',
  lineChart: 'Line chart',
  lineSummary: '{chart}: {points} per series, {series}, values from {min} to {max}',
  points: '{count} points',
  pointsOne: '{count} point',
  scatterChart: 'Scatter chart',
  bubbleChart: 'Bubble chart',
  connectedChart: 'Connected scatter chart',
  scatterSummary: '{chart}: {points}, {series}, x from {xMin} to {xMax}, y from {yMin} to {yMax}',
  pointsSkipped: '{count} points skipped',
  pointsSkippedOne: '{count} point skipped',
  trendSummary: '{summary}. Linear trend {trend}',
  linearTrend: 'Linear trend',
  trendEquation: 'y = {slope}x {sign} {intercept} (R squared {fit})',
  defaultSeries: 'Points',
  pointName: 'Point {n}',
  point: 'Point',
  xColumn: 'X',
  yColumn: 'Y',
  sizeColumn: 'Size',
  pointTitle: '{name}: x {x}, y {y}',
  pointSizeTitle: '{title}, size {size}',
  radarChart: 'Radar chart',
  radarSummary: '{chart}: {axes}, {series}, values from {min} to {max}, scale {low} to {high}',
  axes: '{count} axes',
  axesOne: '{count} axis',
  axis: 'Axis',
  donutChart: 'Donut chart',
  donutSummary: '{chart}: {segments}, total {total}',
  segments: '{count} segments',
  segmentsOne: '{count} segment',
  funnelChart: 'Funnel chart',
  pyramidChart: 'Pyramid chart',
  funnelBarChart: 'Funnel bar chart',
  funnelStepChart: 'Funnel step chart',
  funnelSummary: '{chart}: {stages}, from {first} ({firstValue}) to {last} ({lastValue})',
  funnelCut: '{summary}, first {shown} of {total} stages drawn',
  stages: '{count} stages',
  stagesOne: '{count} stage',
  stage: 'Stage',
  stageName: 'Stage {n}',
  ofPrevious: '{title} ({rate} of previous stage)',
  percentPrevious: 'Percent of previous stage',
  percentFirst: 'Percent of first stage',
  waterfallChart: 'Waterfall chart',
  waterfallSummary: '{chart}: {bars}, from {from} to {to}',
  bars: '{count} bars',
  barsOne: '{count} bar',
  increases: '{count} increases',
  increasesOne: '{count} increase',
  decreases: '{count} decreases',
  decreasesOne: '{count} decrease',
  increase: 'Increase',
  decrease: 'Decrease',
  total: 'Total',
  increaseWord: 'increase',
  decreaseWord: 'decrease',
  changeWord: 'change',
  startWord: 'start',
  subtotalWord: 'subtotal',
  totalWord: 'total',
  runningTitle: '{title} (total {value})',
  bar: 'Bar',
  change: 'Change',
  runningTotal: 'Running total',
  gauge: 'Gauge',
  gaugeEmpty: '{name}: No data',
  heatmapSummary: 'Heatmap: {rows} by {columns}',
  heatmapRange: '{summary}, values from {min} to {max}',
  heatmapNoValues: '{summary}, no values',
  rows: '{count} rows',
  rowsOne: '{count} row',
  columns: '{count} columns',
  columnsOne: '{count} column',
  rowName: 'Row {n}',
  columnName: 'Column {n}',
  calendar: 'Calendar heatmap',
  calendarSummary: '{chart}: {days} from {start} to {end}, {total} in total on {active}',
  days: '{count} days',
  daysOne: '{count} day',
  activeDays: '{count} active days',
  activeDaysOne: '{count} active day',
  entriesSkipped: '{count} entries with an invalid date or value were skipped.',
  entriesSkippedOne: '{count} entry with an invalid date or value was skipped.',
  rangeCapped: 'Showing the last {days} days of the range.',
  monthCaption: '{name}: data by month',
  month: 'Month',
  activeDaysColumn: 'Active days',
  busiestDay: 'Busiest day',
  emptyDays: 'Days without data',
  bulletChart: 'Bullet chart',
  bulletSummary: '{chart}: {measures}',
  measures: '{count} measures',
  measuresOne: '{count} measure',
  measure: 'Measure',
  measureName: 'Measure {n}',
  target: 'Target',
  ranges: 'Ranges',
  rangesLegend: 'Ranges, darker is lower',
  scaleTitle: '{label}: scale from {min} to {max}',
  rangeTitle: '{label}: range {n} of {total}, up to {value}',
  targetTitle: '{label} target: {value}',
  upTo: 'up to {value}',
  beyondScale: 'Value is beyond the end of the scale',
  measuresCut: 'Showing the first {shown} of {total} measures.',
  measuresWithoutValue: '{count} measures without a valid value are drawn without a bar.',
  measuresWithoutValueOne: '{count} measure without a valid value is drawn without a bar.',
  scrollable: '{name}, scrollable',
  sankey: 'Sankey diagram',
  sankeySummary: '{chart}: {nodes}, {flows}, {layers}',
  nodes: '{count} nodes',
  nodesOne: '{count} node',
  flows: '{count} flows',
  flowsOne: '{count} flow',
  layers: '{count} layers',
  layersOne: '{count} layer',
  flowTitle: '{source} to {target}: {value}',
  flowCaption: '{name}: flows',
  from: 'From',
  to: 'To',
  flowsInvalid: '{count} flows left out: a flow needs a source, a target and a value above zero.',
  flowsInvalidOne: '{count} flow left out: a flow needs a source, a target and a value above zero.',
  flowsSelf: '{count} flows from a node to itself left out.',
  flowsSelfOne: '{count} flow from a node to itself left out.',
  flowsCycle: '{count} flows left out because they close a loop.',
  flowsCycleOne: '{count} flow left out because they close a loop.',
  treemap: 'Treemap',
  treemapSummary: '{chart}: {items}, {groups}, total {total}',
  items: '{count} items',
  itemsOne: '{count} item',
  groups: '{count} top-level groups',
  groupsOne: '{count} top-level group',
  item: 'Item',
  itemName: 'Item {n}',
  drillAll: 'All',
  drillLevel: 'Open group',
  drillInto: '{item}. Open {group}',
  shareTitle: '{path}: {value} ({percent} of total)',
  entriesIgnored: '{count} entries left out: a value must be a number above zero.',
  entriesIgnoredOne: '{count} entry left out: a value must be a number above zero.',
  itemsHidden: '{count} items too small to draw.',
  itemsHiddenOne: '{count} item too small to draw.',
  winLossSummary: 'Wins and losses: {wins}, {losses}, {even} even',
  wins: '{count} wins',
  winsOne: '{count} win',
  losses: '{count} losses',
  lossesOne: '{count} loss',
  trendPoints: 'Trend: {points}, from {first} to {last}, min {min}, max {max}',
  noChecks: 'No checks yet',
  checks: '{count} checks',
  checksOne: '{count} check',
  up: 'up',
  degraded: 'degraded',
  down: 'down',
  unknown: 'unknown',
}

export type ChartLabelKey = keyof typeof CHART_LABELS
export type ChartLabels = Partial<Record<ChartLabelKey, string>> & { [key: string]: string | undefined }

/** Names whose `One`, `Few`, `Many` (and so on) forms are read too. */
const PLURALS = Object.keys(CHART_LABELS).filter((key) => `${key}One` in CHART_LABELS) as ChartLabelKey[]

export interface ChartFormatProps {
  locale?: string
  formatOptions?: Intl.NumberFormatOptions
}

function usable(locale: string | undefined): string | undefined {
  if (!locale) return undefined
  try {
    return Intl.getCanonicalLocales(locale).length ? locale : undefined
  } catch {
    return undefined
  }
}

export function useChartText(props: ChartFormatProps, override: () => ChartLabels | undefined = () => undefined) {
  const config = useConfig()
  const provided = useConfigLabels('chart', CHART_LABELS, PLURALS)
  const labels = computed(() => mergeLabels<Record<string, string | undefined>>(provided.value, override(), PLURALS) as Record<string, string>)
  const locale = computed(() => usable(props.locale) ?? usable(config.value.locale))

  const label = (key: ChartLabelKey): string => labels.value[key] ?? CHART_LABELS[key]
  /** `{name}` placeholders; numbers are inserted as given, so format them first. */
  const text = (key: ChartLabelKey, values: Record<string, string | number>) =>
    fillTemplate(label(key), Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v)])))
  const count = (n: number) => (locale.value ? formatNumber(n, locale.value) : String(n))
  const plural = (name: ChartLabelKey, n: number) => pluralText(labels.value, name, n, locale.value ?? 'en').replace(new Intl.NumberFormat(locale.value ?? 'en').format(n), count(n))
  const number = (n: number) => formatNumber(n, locale.value, props.formatOptions)
  const compact = (n: number) => formatCompact(n, locale.value, props.formatOptions)
  const axis = (ticks: readonly number[]) => tickFormatter(ticks, locale.value, props.formatOptions)
  /** A share given in percent points: `62.5%`. */
  const percent = (n: number) =>
    locale.value ? new Intl.NumberFormat(locale.value, { style: 'percent', maximumFractionDigits: 1 }).format(n / 100) : `${n}%`

  return { labels, locale, label, text, plural, count, number, compact, percent, axis }
}
