import { toValue, type MaybeRefOrGetter } from 'vue'
import type { BoardCardMoveRequest } from '../BoardCard/BoardCard.vue'
import type { BoardColumnMoveEvent } from './BoardColumn.vue'

export interface BoardColumnData<Card extends { id: string } = { id: string }> {
  id: string
  cards: Card[]
}

export interface UseBoardMovesOptions {
  /** Return false to refuse a move (workflow rules, locked columns). Applies to drops, keyboard and menu moves. */
  canMove?: (move: BoardColumnMoveEvent) => boolean
  /** Called after the data changed, for example to save it. */
  onMoved?: (move: BoardColumnMoveEvent) => void
}

/**
 * Applies `BoardColumn` drops and `BoardCard` move requests to reactive column data, which it mutates in place.
 * The components restore focus and announce the result once the data renders.
 */
export function useBoardMoves<Card extends { id: string }>(columns: MaybeRefOrGetter<BoardColumnData<Card>[]>, options: UseBoardMovesOptions = {}) {
  const sourceOf = (cardId: string) => toValue(columns).find((c) => c.cards.some((card) => card.id === cardId))

  /** Returns false when nothing changed: unknown ids, a refused move or the same position. */
  function move(event: BoardColumnMoveEvent): boolean {
    const source = sourceOf(event.cardId)
    const target = toValue(columns).find((c) => c.id === event.to)
    if (!source || !target) return false
    const at = source.cards.findIndex((card) => card.id === event.cardId)
    const end = target.cards.length - (source === target ? 1 : 0)
    const index = Math.min(end, Math.max(0, Number.isFinite(event.index) ? Math.trunc(event.index) : end))
    if (source === target && index === at) return false
    const applied: BoardColumnMoveEvent = { cardId: event.cardId, from: source.id, to: target.id, index }
    if (options.canMove && !options.canMove(applied)) return false
    const [card] = source.cards.splice(at, 1)
    target.cards.splice(index, 0, card!)
    options.onMoved?.(applied)
    return true
  }

  /** Keyboard and menu moves: up and down reorder, left and right go to the end of the neighbouring column. */
  function nudge(request: BoardCardMoveRequest): boolean {
    const all = toValue(columns)
    const source = sourceOf(request.cardId)
    if (!source) return false
    const { cardId, direction } = request
    if (direction === 'up' || direction === 'down') {
      const at = source.cards.findIndex((card) => card.id === cardId)
      return move({ cardId, to: source.id, index: at + (direction === 'up' ? -1 : 1) })
    }
    const step = (direction === 'left') === !!request.rtl ? 1 : -1
    const target = all[all.indexOf(source) + step]
    return !!target && move({ cardId, to: target.id, index: target.cards.length })
  }

  return { move, nudge }
}
