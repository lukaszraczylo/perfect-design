import type { PluralLabel } from '../../../lib/plural'

export interface DataTableLabels extends Partial<PluralLabel<'pageSelected'>> {
  /** Name of the pager landmark. */
  pagination: string
  /** `{from}`, `{to}` and `{total}`. */
  summary: string
  /** `{page}` and `{pages}`. */
  page: string
  previous: string
  next: string
  selectAllRows: string
  /** `{row}` is the row header text. */
  selectRow: string
  /** Stands in for `{row}` without a row header column; its `{row}` is the row number. */
  row: string
  /** Card label of the checkbox cell. */
  select: string
  /** Name of a row's expand button. `{row}` is the row header text. */
  rowDetails: string
  /** Name of the expand column. */
  detailsColumn: string
  /** `{column}` is the column header. */
  sortedAscending: string
  sortedDescending: string
  /** Shown by the cards-layout sort combobox when nothing matches. */
  noMatchingColumns: string
  /** `{count}` is the number of all matching rows. */
  selectAllMatching?: string
  allSelected?: string
  clearSelection?: string
}

export const DATA_TABLE_LABELS: DataTableLabels & { pageSelected: string; selectAllMatching: string; allSelected: string; clearSelection: string } = {
  pagination: 'Pagination',
  summary: 'Showing {from}–{to} of {total}',
  page: 'Page {page} of {pages}',
  previous: 'Previous',
  next: 'Next',
  selectAllRows: 'Select all rows',
  selectRow: 'Select {row}',
  row: 'row {row}',
  select: 'Select',
  rowDetails: 'Details for {row}',
  detailsColumn: 'Details',
  sortedAscending: 'Sorted by {column}, ascending',
  sortedDescending: 'Sorted by {column}, descending',
  noMatchingColumns: 'No matching columns',
  pageSelected: '{count} rows on this page are selected.',
  pageSelectedOne: '{count} row on this page is selected.',
  selectAllMatching: 'Select all {count} rows',
  allSelected: 'All {count} rows are selected.',
  clearSelection: 'Clear selection',
}
