import { defineComponent, h, renderSlot, type PropType, type Slots } from 'vue'
import { cn } from '../../../lib/cn'
import { faChevronDown, faChevronRight } from '../../../lib/icons'
import { focusRing } from '../../../lib/styles'
import Icon from '../../primitives/Icon/Icon.vue'
import TableCell from '../Table/TableCell.vue'
import TableHead from '../Table/TableHead.vue'
import TableRow from '../Table/TableRow.vue'
import { tableCheckboxClasses } from './selectStyles'
import type { DataTableColumn, RowId } from './types'
import type { PinnedAttrs } from './usePinnedColumns'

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
  expandName: (entry: DataTableEntry, position: number) => string
  expandLabel: () => string
  detailId: (entry: DataTableEntry) => string
  colCount: () => number
  onExpand: (entry: DataTableEntry) => void
  /** Sticky offset and classes of a pinned column's cell; undefined when it scrolls. */
  pin: (key: string) => PinnedAttrs | undefined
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
    expandable: Boolean,
    expanded: Boolean,
    active: Boolean,
    tabStop: { type: Number, default: undefined },
    rowClass: { type: String, default: undefined },
    slotFns: { type: Object as PropType<Slots>, required: true },
    api: { type: Object as PropType<DataTableRowApi>, required: true },
    /** Changes when the owner must re-render every row. */
    revision: { type: Number, required: true },
    /** Position among the windowed rows; unset when every row is rendered. */
    windowIndex: { type: Number, default: undefined },
    /** Heights of the spacer rows before this one, and of the one after it. */
    spaceBefore: { type: Array as PropType<number[]>, default: undefined },
    spaceAfter: { type: Number, default: 0 },
  },
  setup(props) {
    return () => {
      const { entry, position, api, slotFns } = props
      const cells = entry.cells.map(({ column, value }) => {
        const scope = { row: entry.row, value, column, index: entry.index }
        const content = () => [renderSlot(slotFns, `cell-${column.key}`, scope, () => [renderSlot(slotFns, 'cell', scope, () => [api.format(value)])])]
        const pin = api.pin(column.key)
        const shared = { key: column.key, align: api.alignOf(column), ...pin?.bind }
        return column.rowHeader
          ? h(TableHead, { ...shared, scope: 'row', class: cn(api.headerClass(), column.class, api.cellExtra(column), pin?.class) }, { default: content })
          : h(TableCell, { ...shared, numeric: api.isNumeric(column), label: api.cellLabel(column), class: cn(column.class, api.cellExtra(column), pin?.class) }, { default: content })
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
        const pin = api.pin('__select')
        const attrs = { key: '__select', label: api.selectLabel(), class: cn(api.selectCellClass(), pin?.class), ...pin?.bind }
        cells.unshift(h(TableCell, attrs, { default: () => [box] }))
      }
      if (props.expandable) {
        const toggle = h(
          'button',
          {
            type: 'button',
            'data-slot': 'data-table-expand',
            'aria-label': api.expandName(entry, position),
            'aria-expanded': props.expanded ? 'true' : 'false',
            'aria-controls': props.expanded ? api.detailId(entry) : undefined,
            class: cn('inline-flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground pointer-coarse:size-11', focusRing),
            onClick: () => api.onExpand(entry),
          },
          [h(Icon, { icon: props.expanded ? faChevronDown : faChevronRight, class: cn('size-3', !props.expanded && 'rtl:rotate-180') })],
        )
        const pin = api.pin('__expand')
        const attrs = { key: '__expand', label: api.expandLabel(), class: cn(api.selectCellClass(), pin?.class), ...pin?.bind }
        cells.unshift(h(TableCell, attrs, { default: () => [toggle] }))
      }
      const main = h(
        TableRow,
        {
          'data-slot': 'data-table-row',
          selected: props.selected,
          class: props.rowClass,
          tabindex: props.tabStop,
          'aria-current': props.active ? 'true' : undefined,
          'data-active': props.active ? '' : undefined,
          'data-index': props.windowIndex,
          // Row 1 is the header row.
          'aria-rowindex': props.windowIndex === undefined ? undefined : props.windowIndex + 2,
          onClick: (event: MouseEvent) => api.onClick(entry, event),
          onKeydown: (event: KeyboardEvent) => api.onKeydown(entry, position, event),
        },
        { default: () => cells },
      )
      // A spacer stands for the rows that are not rendered.
      const space = (height: number, key: string) =>
        h('tr', { key, 'data-slot': 'data-table-spacer', 'aria-hidden': 'true' }, [h('td', { colspan: api.colCount(), class: 'p-0', style: { height: `${height}px` } })])
      if (!props.expandable) {
        if (!props.spaceBefore?.length && !props.spaceAfter) return main
        const before = (props.spaceBefore ?? []).map((height, i) => space(height, `before-${i}`))
        return [...before, main, ...(props.spaceAfter ? [space(props.spaceAfter, 'after')] : [])]
      }
      const detail = props.expanded
        ? h(
            TableRow,
            { id: api.detailId(entry), 'data-slot': 'data-table-detail' },
            {
              default: () => [
                h(TableCell, { colspan: api.colCount() }, { default: () => [renderSlot(slotFns, 'expanded', { row: entry.row, index: entry.index })] }),
              ],
            },
          )
        : null
      return [main, detail]
    }
  },
})
