import type { PluralLabel } from '../../../lib/plural'

export type DataGridLabels = PluralLabel<'copied'> & {
  selectAll: string
  /** `{row}` is the row number. */
  selectRow: string
  loading: string
  loaded: string
  /** `{column}` is the column header. */
  sortedAscending: string
  sortedDescending: string
  sortCleared: string
  /** `{column}` and `{width}` (pixels). */
  columnWidth: string
  resizeColumn: string
  editCell: string
  changed: string
  numberError: string
  optionError: string
  copyFailed: string
}

export const DATA_GRID_LABELS: DataGridLabels = {
  selectAll: 'Select all rows',
  selectRow: 'Select row {row}',
  loading: 'Loading rows',
  loaded: 'Rows loaded',
  sortedAscending: 'Sorted by {column}, ascending',
  sortedDescending: 'Sorted by {column}, descending',
  sortCleared: 'Sort cleared for {column}',
  columnWidth: '{column} column {width} pixels wide',
  resizeColumn: 'Resize {column} column',
  editCell: 'Edit {column}',
  changed: '{column} changed',
  numberError: 'Enter a number',
  optionError: 'Choose one of the options',
  copied: 'Copied {count} cells',
  copiedOne: 'Copied {count} cell',
  copyFailed: 'Copy failed',
}
