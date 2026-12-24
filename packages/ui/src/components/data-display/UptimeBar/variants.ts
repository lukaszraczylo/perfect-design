import { cva, type VariantProps } from '../../../lib/cva'
import { forcedMark, trackSurface } from '../../../lib/styles'

export const UPTIME_STATES = ['up', 'degraded', 'down', 'unknown'] as const
export type UptimeState = (typeof UPTIME_STATES)[number]

export const UPTIME_SIZES = ['sm', 'md', 'lg'] as const
export type UptimeSize = (typeof UPTIME_SIZES)[number]

/** Above this many segments the gap between them is dropped so the row still fits a 320px screen. */
export const UPTIME_DENSE_AT = 100

/** English state names; `stateLabels` overrides them per state. */
export const UPTIME_STATE_LABELS: Record<UptimeState, string> = { up: 'up', degraded: 'degraded', down: 'down', unknown: 'unknown' }

export const uptimeBarVariants = cva('flex w-full items-stretch overflow-hidden', {
  variants: {
    size: { sm: 'h-4', md: 'h-8', lg: 'h-12' },
    gap: { true: 'gap-px', false: 'gap-0' },
  },
  defaultVariants: { size: 'md', gap: true },
})

export const uptimeSegmentVariants = cva(`flex-1 rounded-xs ${forcedMark}`, {
  variants: {
    state: {
      // Passing checks may shrink to nothing so a dense bar never clips; a failure keeps at least 1px.
      up: 'min-w-0 bg-success',
      // Height tells the states apart where forced colours flatten the palette.
      degraded: 'min-w-px bg-warning forced-colors:h-2/3 forced-colors:self-end',
      down: 'min-w-px bg-destructive forced-colors:h-1/3 forced-colors:self-end',
      unknown: `min-w-0 ${trackSurface} forced-colors:border forced-colors:border-[CanvasText]`,
    },
  },
  defaultVariants: { state: 'unknown' },
})

export type UptimeBarVariants = VariantProps<typeof uptimeBarVariants>
export type UptimeSegmentVariants = VariantProps<typeof uptimeSegmentVariants>
