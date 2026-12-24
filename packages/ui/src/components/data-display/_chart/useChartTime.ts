/**
 * Time zone, locale and date text of a time axis. Zone: the `timeZone` prop, then the ConfigProvider, then UTC, never the
 * device zone, so server and client print the same text.
 */
import { computed } from 'vue'
import { useConfig } from '../../layout/ConfigProvider/config'
import { DEFAULT_TIME_LOCALE } from '../../typography/RelativeTime/format'
import { formatTime, parseTime, precisionOf, timeTicks, type TimePrecision, type TimeTickOptions, type ChartTimeUnit } from './timeScale'

export interface ChartTimeFormatContext {
  /** `tick` for axis labels, `tooltip` for tooltips, the summary and the data table. */
  kind: 'tick' | 'tooltip'
  /** Step of the axis ticks; for `tooltip` the finest part of the clock the data uses. */
  unit: ChartTimeUnit
  locale: string
  timeZone: string
}
export type ChartTimeFormatter = (time: Date, context: ChartTimeFormatContext) => string

const DEFAULT_ZONE = 'UTC'

function usableZone(zone: string | undefined): string | undefined {
  if (!zone?.trim()) return undefined
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone })
    return zone
  } catch {
    return undefined
  }
}

export function useChartTime(props: { timeZone?: string; timeFormatter?: ChartTimeFormatter }, locale: () => string | undefined) {
  const config = useConfig()
  const zone = computed(() => usableZone(props.timeZone) ?? config.value.timeZone ?? DEFAULT_ZONE)
  const tag = computed(() => locale() ?? DEFAULT_TIME_LOCALE)

  const custom = (kind: ChartTimeFormatContext['kind']) => {
    const format = props.timeFormatter
    return format ? (t: number, unit: ChartTimeUnit) => format(new Date(t), { kind, unit, locale: tag.value, timeZone: zone.value }) : undefined
  }
  const parse = (value: unknown) => parseTime(value, zone.value)
  const precision = (times: readonly number[]) => precisionOf(times, zone.value)
  /** Full date text of one instant. */
  const format = (t: number, detail: TimePrecision) =>
    custom('tooltip')?.(t, detail) ?? formatTime(t, { zone: zone.value, locale: tag.value, precision: detail })
  const ticks = (o: Omit<TimeTickOptions, 'zone' | 'locale' | 'format'>, fallback?: (t: number) => string) =>
    timeTicks({ ...o, zone: zone.value, locale: tag.value, format: custom('tick') ?? fallback })

  return { zone, locale: tag, parse, precision, format, ticks }
}
