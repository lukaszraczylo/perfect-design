import { cn } from '../../../lib/cn'
import type { TableVariant } from '../Table/variants'

/** Which side of a pinned group this cell closes: it draws the border against the scrolling columns. */
export type PinnedEdge = 'start' | 'end' | undefined

// Borders, not shadows: they survive forced colours, and `border-collapse` borders do not travel with sticky cells.
const EDGES = { start: 'after:border-e after:border-e-border', end: 'after:border-s after:border-s-border' }
/** Opaque colour of what the table sits on: a card, a dialog or the page. */
const SURFACE = 'bg-(--pd-surface,var(--background))'
const BASE = 'sticky z-1 bg-clip-padding after:pointer-events-none after:absolute after:inset-0'

export const pinnedHeadClasses = (edge: PinnedEdge, variant: TableVariant): string =>
  cn(BASE, 'group-data-[sticky]/table:z-20', variant === 'filled' ? 'bg-muted' : SURFACE, edge && EDGES[edge])

// The cell is opaque; `before` repeats the row's translucent tint on top, so it matches the unpinned cells exactly.
export const pinnedCellClasses = (edge: PinnedEdge, striped: boolean): string =>
  cn(
    BASE,
    SURFACE,
    'before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:transition-colors',
    striped && '[tr:nth-child(even):not([data-state=selected])>&]:before:bg-muted/30',
    // The extra `tbody` outranks the stripe.
    '[@media(hover:hover)]:[tbody>tr:hover:not([data-state=selected])>&]:before:bg-muted/50',
    '[tr[data-state=selected]>&]:before:bg-muted',
    // The row's own ring and outline sit under the pinned cells, so they are redrawn here.
    '[tr[data-active]>&]:after:border-y-2 [tr[data-active]>&]:after:border-y-primary',
    '[tr:focus-visible>&]:after:border-y-2 [tr:focus-visible>&]:after:border-y-foreground',
    edge && EDGES[edge],
  )
