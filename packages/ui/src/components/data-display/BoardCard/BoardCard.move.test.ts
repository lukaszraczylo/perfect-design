import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, reactive, ref, type VNode } from 'vue'
import { ConfigProvider } from '../../layout/ConfigProvider'
import { BoardColumn, useBoardMoves, type BoardColumnData } from '../BoardColumn'
import { BoardCard, type BoardCardMoveRequest } from './index'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
  vi.useRealTimers()
})

const data = (): BoardColumnData<{ id: string }>[] => reactive([
  { id: 'todo', cards: [{ id: 'a' }, { id: 'b' }] },
  { id: 'done', cards: [] },
])

interface BoardOptions {
  columns?: ReturnType<typeof data>
  card?: Record<string, unknown>
  column?: Record<string, unknown>
  wrap?: (board: VNode) => VNode
  onMove?: (request: BoardCardMoveRequest, column: { announce: (m: string) => void }) => void
}
function board({ columns = data(), card = {}, column = {}, wrap = (b) => b, onMove }: BoardOptions = {}) {
  const { nudge, move } = useBoardMoves(columns)
  const refs = ref<{ announce: (m: string) => void }[]>([])
  const w = mount(
    defineComponent({
      setup: () => () =>
        wrap(
          h(
            'div',
            columns.map((c, i) =>
              h(BoardColumn, { ...column, id: c.id, key: c.id, title: c.id, onMove: move, ref: (r: unknown) => (refs.value[i] = r as never) }, {
                default: () => c.cards.map((k) => h(BoardCard, { ...card, id: k.id, key: k.id, title: k.id.toUpperCase(), onMove: (r: BoardCardMoveRequest) => { onMove?.(r, refs.value[i]!); nudge(r) } })),
              }),
            ),
          ),
        ),
    }),
    { attachTo: document.body },
  )
  mounted.push(w)
  return { w, columns }
}
const cardEl = (id: string) => document.querySelector<HTMLElement>(`[data-card-id="${id}"]`)!
const statuses = () => Array.from(document.querySelectorAll('[data-slot="board-column-status"]'), (s) => s.textContent)
async function press(id: string, key: string) {
  cardEl(id).focus()
  cardEl(id).dispatchEvent(new KeyboardEvent('keydown', { key, altKey: true, bubbles: true, cancelable: true }))
  await flushPromises()
  await nextTick()
}

describe('BoardCard keyboard and menu moves', () => {
  it('keeps focus on the card across columns and announces the move', async () => {
    board()
    await press('a', 'ArrowRight')
    expect(document.activeElement).toBe(cardEl('a'))
    expect(cardEl('a').closest('[data-column-id]')!.getAttribute('data-column-id')).toBe('done')
    expect(statuses()).toEqual(['', 'Moved A to done, position 1'])
  })

  it('announces a reorder within a column', async () => {
    board()
    await press('b', 'ArrowUp')
    expect(document.activeElement).toBe(cardEl('b'))
    expect(statuses()[0]).toBe('Moved B to todo, position 1')
  })

  it('says nothing when the move changes nothing', async () => {
    board()
    await press('a', 'ArrowUp')
    expect(statuses()).toEqual(['', ''])
  })

  it('leaves an announcement the app made itself', async () => {
    board({ onMove: (_r, column) => column.announce('Saved by the app') })
    await press('a', 'ArrowRight')
    expect(statuses()).toEqual(['Saved by the app', ''])
  })

  it('does not take focus back from a control the reader moved to', async () => {
    const columns = data()
    board({ columns })
    const other = document.body.appendChild(document.createElement('button'))
    cardEl('a').focus()
    cardEl('a').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true, cancelable: true }))
    other.focus()
    await flushPromises()
    expect(document.activeElement).toBe(other)
  })

  it('translates through the provider and the labels prop', async () => {
    board({
      column: { labels: { cards: 'Karten', cardsOne: 'Karte' } },
      wrap: (b) => h(ConfigProvider, { labels: { 'boardColumn.moved': '{name} nach {column} ({position})', 'boardCard.hint': 'Alt und Pfeil' } }, () => b),
    })
    expect(cardEl('a').querySelector('[data-slot="board-card-hint"]')!.textContent).toBe('Alt und Pfeil')
    expect(document.querySelector('[data-slot="board-column-count-label"]')!.textContent).toBe('Karten')
    await press('a', 'ArrowRight')
    expect(statuses()[1]).toBe('A nach done (1)')
  })

  it('has no move button unless moveMenu is set, and none when disabled', () => {
    board()
    expect(document.querySelector('[data-slot="board-card-move"]')).toBeNull()
    board({ card: { moveMenu: true, disabled: true } })
    expect(document.querySelector('[data-slot="board-card-move"]')).toBeNull()
  })

  it('moves a card from the menu with one pointer and focuses it', async () => {
    board({ card: { moveMenu: true } })
    const trigger = cardEl('a').querySelector<HTMLElement>('[data-slot="board-card-move"]')!
    expect(trigger.getAttribute('aria-label')).toBe('Move A')
    trigger.focus()
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await flushPromises()
    const items = Array.from(document.querySelectorAll<HTMLElement>('[data-slot="dropdown-menu-item"]'))
    expect(items.map((i) => i.textContent?.trim())).toEqual(['Move up', 'Move down', 'Move left', 'Move right'])
    items[3]!.click()
    await flushPromises()
    await new Promise((r) => setTimeout(r, 20))
    expect(cardEl('a').closest('[data-column-id]')!.getAttribute('data-column-id')).toBe('done')
    expect(document.activeElement).toBe(cardEl('a'))
    expect(statuses()[1]).toBe('Moved A to done, position 1')
  })

  it('marks right-to-left requests so left goes to the next column', async () => {
    const seen: BoardCardMoveRequest[] = []
    board({ onMove: (r) => seen.push(r), wrap: (b) => h('div', { style: 'direction: rtl' }, [b]) })
    cardEl('a').style.direction = 'rtl'
    await press('a', 'ArrowLeft')
    expect(seen[0]).toMatchObject({ direction: 'left', rtl: true })
    expect(cardEl('a').closest('[data-column-id]')!.getAttribute('data-column-id')).toBe('done')
  })
})

describe('useBoardMoves', () => {
  it('applies drops, refuses unknown ids, unchanged positions and canMove', () => {
    const columns = data()
    const moved: unknown[] = []
    const { move, nudge } = useBoardMoves(columns, { canMove: (m) => m.to !== 'done', onMoved: (m) => moved.push(m) })
    expect(move({ cardId: 'zz', to: 'todo', index: 0 })).toBe(false)
    expect(move({ cardId: 'a', to: 'nowhere', index: 0 })).toBe(false)
    expect(move({ cardId: 'a', to: 'todo', index: 0 })).toBe(false)
    expect(move({ cardId: 'a', to: 'done', index: 0 })).toBe(false)
    expect(nudge({ cardId: 'a', direction: 'right' })).toBe(false)
    expect(nudge({ cardId: 'a', direction: 'left' })).toBe(false)
    expect(nudge({ cardId: 'zz', direction: 'up' })).toBe(false)
    expect(nudge({ cardId: 'b', direction: 'down' })).toBe(false)
    expect(move({ cardId: 'a', to: 'todo', index: 99 })).toBe(true)
    expect(columns[0]!.cards.map((c) => c.id)).toEqual(['b', 'a'])
    expect(moved).toEqual([{ cardId: 'a', from: 'todo', to: 'todo', index: 1 }])
  })
})
