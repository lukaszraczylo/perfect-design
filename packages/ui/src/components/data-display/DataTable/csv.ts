import { neutralizeFormula } from '../DataGrid/tsv'
import { orderPinned } from './pinned'
import type { DataTableColumn, RowId } from './types'

export interface CsvOptions<R> {
  /** Export only the rows with these ids, in row order. Leave out to export every row. */
  selected?: readonly RowId[]
  /** Same meaning as the `DataTable` prop. Default `'id'`; a row without an id uses its index. */
  rowKey?: keyof R | ((row: R, index: number) => RowId)
  /** Prefix text a spreadsheet would run as a formula with an apostrophe (default true). Numbers are left alone. */
  neutralizeFormulas?: boolean
  /** Field separator (default `,`). */
  delimiter?: string
}

const property = <R>(row: R, key: PropertyKey): unknown => (row === null || row === undefined ? undefined : (row as Record<PropertyKey, unknown>)[key])

function text(value: unknown): string {
  if (value === null || value === undefined || typeof value === 'function') return ''
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString()
  if (typeof value === 'object') return JSON.stringify(value) ?? ''
  return String(value)
}

/** RFC 4180 CSV of a table's columns (actions columns left out, pinned ones in shown order): a header line, then one line per row. */
export function toCsv<R>(columns: readonly DataTableColumn<R>[], rows: readonly R[], options: CsvOptions<R> = {}): string {
  const { selected, rowKey = 'id' as keyof R, neutralizeFormulas = true, delimiter = ',' } = options
  const used = orderPinned((Array.isArray(columns) ? columns : []).filter((c) => !c.actions))
  if (used.length === 0) return ''
  const field = (value: unknown): string => {
    if (typeof value === 'number') return Number.isFinite(value) ? String(value) : ''
    const raw = text(value)
    const safe = neutralizeFormulas ? neutralizeFormula(raw) : raw
    return safe.includes(delimiter) || /["\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
  }
  const wanted = selected ? new Set(selected) : null
  const idOf = (row: R, index: number): unknown => {
    const raw = typeof rowKey === 'function' ? rowKey(row, index) : property(row, rowKey)
    return typeof raw === 'string' || typeof raw === 'number' ? raw : index
  }
  const lines = [used.map((c) => field(c.header)).join(delimiter)]
  ;(Array.isArray(rows) ? rows : []).forEach((row, index) => {
    if (wanted && !wanted.has(idOf(row, index) as RowId)) return
    lines.push(used.map((c) => field(c.accessor ? c.accessor(row) : property(row, c.key))).join(delimiter))
  })
  return lines.join('\r\n')
}
