import { defineComponent, h, renderSlot, type PropType, type Slots } from 'vue'
import { cn } from '../../../lib/cn'
import TableCell from '../Table/TableCell.vue'
import TableHead from '../Table/TableHead.vue'
import TableRow from '../Table/TableRow.vue'
import { tableCheckboxClasses } from './selectStyles'
import type { DataTableColumn, RowId } from './types'

export interface DataTableEntry<T = unknown> {
  row: T
  index: number
  id: RowId
  renderKey: string
  cells: { column: DataTableColumn<T>; value: unknown }[]
}

/** Functions of the owning table. They read its reactive state, so the row that calls them tracks it. */
export interface DataTableRowApi {
  checkboxName: (entry: DataTableEntry, position: number) => string
  selectLabel: () => string
  selectCellClass: () => string
  headerClass: () => string
  cellLabel: (column: DataTableColumn) => string | undefined
  cellExtra: (column: DataTableColumn) => string | undefined
  alignOf: (column: DataTableColumn) => 'left' | 'center' | 'right' | undefined
  isNumeric: (column: DataTableColumn) => boolean
  format: (value: unknown) => string
  onClick: (entry: DataTableEntry, event: MouseEvent) => void
  onKeydown: (entry: DataTableEntry, position: number, event: KeyboardEvent) => void
  onToggle: (entry: DataTableEntry, event: Event) => void
}

/**
 * One body row. A component of its own so a change to one row (selection, active row) does not re-render the cells of
 * all others, which scales quadratically in Vue's scheduler.
 */
export default defineComponent({
  name: 'DataTableRow',
  inheritAttrs: false,
  props: {
    entry: { type: Object as PropType<DataTableEntry>, required: true },
    position: { type: Number, required: true },
    selectable: Boolean,
    selected: Boolean,
    active: Boolean,
    tabStop: { type: Number, default: undefined },
    rowClass: { type: String, default: undefined },
    slotFns: { type: Object as PropType<Slots>, required: true },
    api: { type: Object as PropType<DataTableRowApi>, required: true },
    /** Changes when the owner must re-render every row. */
    revision: { type: Number, required: true },
  },
  setup(props) {
    return () => {
      const { entry, position, api, slotFns } = props
      const cells = entry.cells.map(({ column, value }) => {
        const scope = { row: entry.row, value, column, index: entry.index }
        const content = () => [renderSlot(slotFns, `cell-${column.key}`, scope, () => [renderSlot(slotFns, 'cell', scope, () => [api.format(value)])])]
        const shared = { key: column.key, align: api.alignOf(column) }
        return column.rowHeader
          ? h(TableHead, { ...shared, scope: 'row', class: cn(api.headerClass(), column.class, api.cellExtra(column)) }, { default: content })
          : h(TableCell, { ...shared, numeric: api.isNumeric(column), label: api.cellLabel(column), class: cn(column.class, api.cellExtra(column)) }, { default: content })
      })
      if (props.selectable) {
        const box = h('input', {
          type: 'checkbox',
          'data-slot': 'data-table-select-row',
          'aria-label': api.checkboxName(entry, position),
          class: tableCheckboxClasses,
          checked: props.selected,
          onChange: (event: Event) => api.onToggle(entry, event),
        })
        cells.unshift(h(TableCell, { key: '__select', label: api.selectLabel(), class: api.selectCellClass() }, { default: () => [box] }))
      }
      return h(
        TableRow,
        {
          'data-slot': 'data-table-row',
          selected: props.selected,
          class: props.rowClass,
          tabindex: props.tabStop,
          'aria-current': props.active ? 'true' : undefined,
          'data-active': props.active ? '' : undefined,
          onClick: (event: MouseEvent) => api.onClick(entry, event),
          onKeydown: (event: KeyboardEvent) => api.onKeydown(entry, position, event),
        },
        { default: () => cells },
      )
    }
  },
})
