<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref, useId } from 'vue'
import { requireText, violation } from '../../../lib/contract'
import { isRtl } from '../../../lib/direction'
import { useInheritedDirection } from '../../../lib/use-direction'
import { faEllipsis } from '../../../lib/icons'
import { fillTemplate, mergeLabels } from '../../../lib/plural'
import { cn } from '../../../lib/cn'
import type { BaseProps } from '../../../lib/types'
import { useConfigLabels } from '../../layout/ConfigProvider/config'
import DropdownMenu from '../../overlays/DropdownMenu/DropdownMenu.vue'
import DropdownMenuContent from '../../overlays/DropdownMenu/DropdownMenuContent.vue'
import DropdownMenuItem from '../../overlays/DropdownMenu/DropdownMenuItem.vue'
import DropdownMenuTrigger from '../../overlays/DropdownMenu/DropdownMenuTrigger.vue'
import Button from '../../primitives/Button/Button.vue'
import Icon from '../../primitives/Icon/Icon.vue'
import { useMountedCheck } from '../_shared/contract'
import { BOARD_CARD_MIME, BoardColumnIdKey, getActiveBoardDrag, setActiveBoardDrag } from './boardDrag'
import { trackBoardMove } from './boardFocus'
import { boardCardVariants, type BoardCardSize, type BoardCardVariant } from './variants'

export type BoardCardDirection = 'up' | 'down' | 'left' | 'right'

/** Keyboard alternative to dragging: Alt + arrow key asks the parent to move the card. */
export interface BoardCardMoveRequest {
  cardId: string
  direction: BoardCardDirection
  /** Id of the column the card is in, when known. */
  from?: string
  /** Set when the card is laid out right to left, where `left` points at the next column. */
  rtl?: boolean
}

export interface BoardCardLabels {
  /** Screen-reader description of the keyboard shortcut. */
  hint: string
  /** Name of the move menu button; `{name}` is the card title. */
  menu: string
  /** Name of the move menu button when the card has no title. */
  menuUntitled: string
  moveUp: string
  moveDown: string
  moveLeft: string
  moveRight: string
}

export interface BoardCardProps extends BaseProps {
  /** Unique card id; sent in the drag payload and `move` events. */
  id: string
  /** Column the card lives in. Defaults to the id of the enclosing `BoardColumn`. */
  columnId?: string
  /** Optional heading rendered above the default slot. */
  title?: string
  variant?: BoardCardVariant
  size?: BoardCardSize
  /** Blocks dragging and the keyboard move shortcut. */
  disabled?: boolean
  /** Show a button with a move menu: the single-pointer alternative to dragging. */
  moveMenu?: boolean
  /** Replace any of the built-in texts, for translation. */
  labels?: Partial<BoardCardLabels>
}

const props = withDefaults(defineProps<BoardCardProps>(), { variant: 'default', size: 'md' })
const emit = defineEmits<{
  /** Drag started. */
  dragstart: [cardId: string]
  /** Drag finished (dropped or cancelled). */
  dragend: [cardId: string]
  /** Alt + arrow key pressed on the focused card, or a move menu item chosen. */
  move: [request: BoardCardMoveRequest]
}>()
defineSlots<{ default?: (p: { dragging: boolean }) => unknown }>()

const direction = useInheritedDirection()
const injectedColumn = inject(BoardColumnIdKey, null)
const from = computed(() => props.columnId ?? injectedColumn?.value)
const dragging = ref(false)
const hintId = useId()

const DEFAULT_LABELS: BoardCardLabels = {
  hint: 'Hold Alt and press an arrow key to move this card.',
  menu: 'Move {name}',
  menuUntitled: 'Move card',
  moveUp: 'Move up',
  moveDown: 'Move down',
  moveLeft: 'Move left',
  moveRight: 'Move right',
}
const provided = useConfigLabels('boardCard', DEFAULT_LABELS)
const text = computed(() => mergeLabels(provided.value, props.labels))
const menuName = computed(() => (props.title ? fillTemplate(text.value.menu, { name: props.title }) : text.value.menuUntitled))
const MENU_ITEMS = [
  ['up', 'moveUp'],
  ['down', 'moveDown'],
  ['left', 'moveLeft'],
  ['right', 'moveRight'],
] as const

const el = ref<HTMLElement | null>(null)
useMountedCheck(() => {
  requireText('BoardCard', 'id', props.id, 'It is sent in the drag payload and `move` events, so give every card a unique id.')
  const card = el.value
  if (!card) return
  if (!card.parentElement?.closest('[role="list"],ul,ol')) {
    violation('BoardCard', 'requires-list', 'must be rendered inside a list. Put it in a BoardColumn (which provides `role="list"`), or in a parent with `role="list"`.')
  }
  // The board is the element that holds the columns (or, for a standalone card, its own parent).
  const board = card.closest('[data-slot="board-column"]')?.parentElement ?? card.parentElement
  const same = board?.querySelectorAll<HTMLElement>(`[data-slot="board-card"][data-card-id="${props.id.replace(/["\\]/g, '\\$&')}"]`)
  if (same && same.length > 1 && same[0] !== card) {
    violation('BoardCard', 'unique-card-ids', `card ids must be unique across the whole board, but "${props.id}" is used more than once. Give each card its own id.`)
  }
})

function onDragstart(e: DragEvent) {
  if (props.disabled) {
    e.preventDefault()
    return
  }
  const payload = { id: props.id, ...(from.value ? { from: from.value } : {}) }
  const dt = e.dataTransfer
  if (dt) {
    dt.effectAllowed = 'move'
    try {
      dt.setData(BOARD_CARD_MIME, JSON.stringify(payload))
      dt.setData('text/plain', props.id)
    } catch {
      // Some browsers throw for unknown MIME types; the module-level record still lets columns accept the drop.
    }
  }
  setActiveBoardDrag(payload)
  dragging.value = true
  emit('dragstart', props.id)
}

function onDragend() {
  if (!dragging.value) return
  dragging.value = false
  if (getActiveBoardDrag()?.id === props.id) setActiveBoardDrag(null)
  emit('dragend', props.id)
}

const KEYS: Record<string, BoardCardDirection> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }
function onKeydown(e: KeyboardEvent) {
  const direction = KEYS[e.key]
  if (!direction || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
  if (e.target !== e.currentTarget) return // ignore keys typed inside nested inputs/buttons
  e.preventDefault()
  requestMove(direction)
}

function requestMove(direction: BoardCardDirection) {
  if (props.disabled) return
  const card = el.value
  if (card) trackBoardMove(card, props.id)
  emit('move', { cardId: props.id, direction, from: from.value, ...(isRtl(card) ? { rtl: true } : {}) })
}

// The menu would hand focus back to its button, which the move is about to re-render; the card takes it instead.
let movedByMenu = false
function chooseMove(direction: BoardCardDirection) {
  movedByMenu = true
  requestMove(direction)
}
function onMenuClose(e: Event) {
  if (!movedByMenu) return
  movedByMenu = false
  e.preventDefault()
  if (el.value?.isConnected) el.value.focus()
}

// An unmounted card never receives dragend; do not leave a stale record behind.
onBeforeUnmount(() => {
  if (dragging.value && getActiveBoardDrag()?.id === props.id) setActiveBoardDrag(null)
})

const classes = computed(() =>
  cn(
    boardCardVariants({ variant: props.variant, size: props.size, draggable: !props.disabled, dragging: dragging.value, disabled: !!props.disabled }),
    props.class,
  ),
)
</script>

<template>
  <div
    ref="el"
    data-slot="board-card"
    role="listitem"
    tabindex="0"
    :data-card-id="id"
    :data-dragging="dragging ? 'true' : undefined"
    :data-disabled="disabled ? 'true' : undefined"
    :draggable="disabled ? 'false' : 'true'"
    :aria-disabled="disabled ? 'true' : undefined"
    :aria-keyshortcuts="disabled ? undefined : 'Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight'"
    :aria-describedby="disabled ? undefined : hintId"
    :class="classes"
    @dragstart="onDragstart"
    @dragend="onDragend"
    @keydown="onKeydown"
  >
    <div v-if="moveMenu && !disabled" data-slot="board-card-header" class="flex items-start justify-between gap-2">
      <span v-if="title" data-slot="board-card-title" class="min-w-0 break-words font-medium leading-snug">{{ title }}</span>
      <DropdownMenu :modal="false" :dir="direction">
        <DropdownMenuTrigger as-child>
          <Button data-slot="board-card-move" variant="ghost" size="icon-xs" class="ms-auto pointer-coarse:size-11" :aria-label="menuName">
            <Icon :icon="faEllipsis" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent data-board-move-menu align="end" @close-auto-focus="onMenuClose">
          <DropdownMenuItem v-for="[direction, key] in MENU_ITEMS" :key="direction" :data-direction="direction" @select="chooseMove(direction)">{{ text[key] }}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
    <span v-else-if="title" data-slot="board-card-title" class="font-medium leading-snug">{{ title }}</span>
    <slot :dragging="dragging" />
    <span v-if="!disabled" :id="hintId" data-slot="board-card-hint" class="sr-only">{{ text.hint }}</span>
  </div>
</template>
