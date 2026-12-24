import type { BaseProps } from '../../../lib/types'
import type { ColumnBase } from '../_shared/column'
import type { DataTableLabels } from './labels'
import type { TableDensity, TableLayout, TableSize, TableVariant } from '../Table/variants'

export type RowId = string | number

export type SortDirection = 'asc' | 'desc'

export interface SortState {
  key: string
  direction: SortDirection
}

export interface DataTableColumn<T = unknown> extends ColumnBase {
  /** Header text. */
  header: string
  /** `start` and `end` are the `DataGrid` names for `left` and `right`; all follow the text direction. */
  align?: ColumnBase['align']
  /** Numeric column: right-aligned (unless `align` is set) with tabular figures. `align: 'right'` implies the same figures. */
  numeric?: boolean
  /** Render this column's body cells as row headers (`<th scope="row">`); the row checkbox is named after it. */
  rowHeader?: boolean
  /** Row actions column (buttons, a menu). With `layout="cards"` below `sm` the cell has no label and sits at the end of the card, separated by a rule. Has no effect on the table layout. */
  actions?: boolean
  /**
   * Keep the column at the inline start or end edge while the table scrolls sideways. Pinned-start columns move first and
   * pinned-end columns last. Released while the pinned columns cover more than half of the table's width, and ignored
   * with `layout="cards"`.
   */
  pinned?: ColumnBase['pinned']
  /** CSS width of the column, e.g. `'8rem'` or `'20%'`. */
  width?: string
  /** Read the cell value from a row. Defaults to `row[key]`. Also used for sorting. */
  accessor?: (row: T) => unknown
  /** Extra classes for this column's header and body cells. */
  class?: string
}

export interface DataTableCellSlotProps<T> {
  row: T
  value: unknown
  column: DataTableColumn<T>
  /** Index of the row in the source `rows` array (not the sorted/paged position). */
  index: number
}

export interface DataTableProps<R> extends BaseProps {
  columns: DataTableColumn<R>[]
  rows: R[]
  /** Row property name or function giving a unique id. Missing ids fall back to the row index. Default `'id'`. */
  rowKey?: keyof R | ((row: R, index: number) => RowId)
  /** Adds a leading checkbox column. */
  selectable?: boolean
  /** 1-based page size. Undefined / 0 / negative / NaN / Infinity disable pagination; fractions are floored. */
  pageSize?: number
  /** The app sorts (on the server): headers still write `v-model:sort`, `rows` keeps its order. */
  manualSort?: boolean
  /** The app pages (on the server): `rows` is the current page and is not sliced. Needs `totalRows`. */
  manualPagination?: boolean
  /** Number of rows across all pages, with `manualPagination`. */
  totalRows?: number
  /** Built-in text, for translation. A `ConfigProvider` can set it too (`dataTable.*`). */
  labels?: Partial<DataTableLabels>
  /** Show skeleton rows instead of data and set aria-busy. */
  loading?: boolean
  /** Number of skeleton rows. Defaults to the page size, else 5. */
  loadingRows?: number
  emptyText?: string
  /** Text for null / undefined cells. */
  nullText?: string
  /** BCP 47 locale for Date cells. Falls back to `ConfigProvider`, then `en`. */
  locale?: string
  /** IANA time zone for Date cells. Falls back to `ConfigProvider`, then `UTC`. */
  timeZone?: string
  /** Make rows clickable (emits `row-click`, keyboard accessible). */
  rowClickable?: boolean
  /** Cell padding scale: `compact`, `default` or `comfortable`. */
  density?: TableDensity
  /** Text size: `sm`, `md` (default) or `lg`. */
  size?: TableSize
  /** `default` (row dividers), `borderless` or `filled` (muted header band). */
  variant?: TableVariant
  /** Tint every second body row. */
  striped?: boolean
  /** Outer frame plus column rules. */
  bordered?: boolean
  /** `table` (default) or `cards`: below the `sm` breakpoint each row becomes a stacked card of label and value pairs. */
  layout?: TableLayout
  stickyHeader?: boolean
  /**
   * Above this many rows on the page only the rows in view are in the DOM, and the table scrolls itself. Ignored with an
   * `expanded` slot or `layout="cards"`. Default: every row is rendered.
   */
  windowAfter?: number
  /** With `selectable` and more than one page, offer to select every matching row (`v-model:all-matching`). */
  selectAllMatching?: boolean
  /**
   * With `layout="cards"`, show a "Sort by" select plus direction button and a "Select all" checkbox above the cards below the
   * `sm` breakpoint (the header row is hidden there). They write the same `sort` and `selected` values as the header. Default
   * `true`; set `false` to supply your own.
   */
  cardControls?: boolean
  /** Cards-layout sort control: `'select'` (default, native select) or `'combobox'` (filterable). Unknown values use the select. */
  cardSortControl?: 'select' | 'combobox'
  /** Visible label of the cards-layout sort select. Default `'Sort by'`. */
  sortByLabel?: string
  /** Name of the cards-layout direction button (its text is the current direction). Default `'Sort direction'`. */
  sortDirectionLabel?: string
  /** Cards-layout select option that clears the sort. Default `'Default order'`. */
  sortDefaultLabel?: string
  /** Default `'Ascending'`. */
  sortAscendingLabel?: string
  /** Default `'Descending'`. */
  sortDescendingLabel?: string
  /** Visible label of the cards-layout "Select all" checkbox. Default `'Select all'`. */
  selectAllLabel?: string
  /** Classes for the scroll container. */
  containerClass?: BaseProps['class']
  /** Class for the inner <table>. `class` goes on the root wrapper. */
  tableClass?: BaseProps['class']
  /** Visually hidden caption. Required unless `label` is set. */
  caption?: string
  /** aria-label for the table. Required unless `caption` is set. */
  label?: string
}
