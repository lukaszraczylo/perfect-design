/**
 * A keyboard or menu move re-renders or remounts the card, which drops focus to `<body>`. This watches for the card to
 * show up at a new position, focuses it again and tells its column, so the column can announce the move.
 */
export const BOARD_MOVED_EVENT = 'perfect-design:board-card-moved'

export interface BoardMovedDetail {
  cardId: string
  /** `manualAnnouncements()` at request time; a later value means the app announced the move itself. */
  announced: number
}

const PENDING_MS = 10_000
let manual = 0
export const noteManualAnnouncement = (): void => void manual++
export const manualAnnouncements = (): number => manual

let cancel: (() => void) | null = null

function position(card: HTMLElement): string {
  const siblings = Array.from(card.parentElement?.querySelectorAll(':scope > [data-slot="board-card"]') ?? [])
  return JSON.stringify([card.closest('[data-slot="board-column"]')?.getAttribute('data-column-id') ?? null, siblings.indexOf(card)])
}

export function trackBoardMove(card: HTMLElement, cardId: string): void {
  cancel?.()
  if (typeof MutationObserver === 'undefined') return
  const doc = card.ownerDocument
  const board = card.closest('[data-slot="board-column"]')?.parentElement ?? card.parentElement
  const selector = `[data-slot="board-card"][data-card-id="${cardId.replace(/["\\]/g, '\\$&')}"]`
  const before = position(card)
  const announced = manualAnnouncements()

  const observer = new MutationObserver(() => {
    const next = board?.querySelector<HTMLElement>(selector) ?? doc.body.querySelector<HTMLElement>(selector)
    if (!next || position(next) === before) return
    stop()
    const active = doc.activeElement
    // Focus the reader moved elsewhere stays where they put it.
    if (!active || active === doc.body || card.contains(active) || next.contains(active) || active.closest('[data-board-move-menu]')) next.focus()
    next.dispatchEvent(new CustomEvent<BoardMovedDetail>(BOARD_MOVED_EVENT, { bubbles: true, detail: { cardId, announced } }))
  })
  const stop = () => {
    observer.disconnect()
    clearTimeout(timer)
    doc.removeEventListener('pointerdown', stop, true)
    cancel = null
  }
  const timer = setTimeout(stop, PENDING_MS)
  doc.addEventListener('pointerdown', stop, true)
  observer.observe(doc.body, { childList: true, subtree: true })
  cancel = stop
}
