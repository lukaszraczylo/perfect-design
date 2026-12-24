import {
  Button,
  DataTable,
  useThemeStore,
  type ButtonProps,
  type DataTableColumn,
} from '@perfect-design/ui'
import { cn } from '@perfect-design/ui/lib/cn'
import { useToastStore } from '@perfect-design/ui/stores/toast'

interface Row {
  name: string
}

export const columns: DataTableColumn<Row>[] = [{ key: 'name', header: 'Name' }]

declare const maybeSize: ButtonProps['size'] | undefined
export const forwarded: ButtonProps = { size: maybeSize }

export const used = [Button, DataTable, useThemeStore, useToastStore, cn]
