import { orderColumns } from '../DataGrid/column-sizing'
import type { DataGridColumn } from '../DataGrid/types'
import type { DataTableColumn } from './types'

/** Column order as shown: pinned-start first, pinned-end last. */
export const orderPinned = <R>(columns: readonly DataTableColumn<R>[]): DataTableColumn<R>[] =>
  orderColumns(columns as unknown as readonly DataGridColumn<R>[]) as unknown as DataTableColumn<R>[]
