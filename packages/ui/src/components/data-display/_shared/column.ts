import type { DataGridPinned } from '../DataGrid/types'

/** The column fields `DataTable` and `DataGrid` share. */
export interface ColumnBase {
  /** Unique column id; also the default row property read and the `cell-<key>` / `header-<key>` slot suffix. */
  key: string
  sortable?: boolean
  /** Logical alignment. `left` and `right` are the `DataTable` names for `start` and `end`. */
  align?: 'left' | 'center' | 'right' | 'start' | 'end'
  /** Keep the column at the inline start or end edge while the table scrolls sideways. */
  pinned?: DataGridPinned
}
