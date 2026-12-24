/**
 * Bounded undo and redo. Each entry is the state BEFORE a change plus a short label for the announcement. Undoing swaps
 * the entry with the current state, so redo is the same move in the other direction.
 */
import type { FlowEdge, FlowNode } from './types'

export interface FlowSnapshot {
  nodes: FlowNode[]
  edges: FlowEdge[]
}
interface Entry {
  state: FlowSnapshot
  /** State right after the change; undo and redo then revert only what differs between the two. */
  after?: FlowSnapshot
  label: string
  key?: string
  at: number
}

export interface FlowStep {
  state: FlowSnapshot
  /** The other end of the recorded change; present when `after` was recorded. */
  from?: FlowSnapshot
  label: string
}

export const COALESCE_MS = 1000

export const cloneSnapshot = (nodes: readonly FlowNode[], edges: readonly FlowEdge[]): FlowSnapshot => ({
  nodes: nodes.map((n) => ({ ...n })),
  edges: edges.map((e) => ({ ...e })),
})

export function historyLimit(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(500, Math.max(1, Math.floor(value))) : 50
}

type Item = { id: string }

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

function revert<T extends Item>(current: readonly T[], from: readonly T[], to: readonly T[]): T[] {
  const before = new Map(from.map((item) => [item?.id, item]))
  const after = new Map(to.map((item) => [item?.id, item]))
  const out: T[] = []
  for (const item of current) {
    const was = before.get(item?.id)
    const will = after.get(item?.id)
    if (was && !will) continue
    if (!was || !will) {
      out.push(item)
      continue
    }
    const next: Record<string, unknown> = { ...item }
    for (const key of new Set([...Object.keys(was), ...Object.keys(will)])) {
      const value = (will as Record<string, unknown>)[key]
      if (Object.is((was as Record<string, unknown>)[key], value)) continue
      if (key in will) next[key] = value
      else delete next[key]
    }
    out.push(next as T)
  }
  const present = new Set(out.map((item) => item?.id))
  to.forEach((item, i) => {
    if (!before.has(item?.id) && !present.has(item?.id)) out.splice(Math.min(i, out.length), 0, { ...item })
  })
  return out
}

/** Applies the difference `from` to `to` onto `current`, so changes made elsewhere since then survive. */
export function applyStep(current: FlowSnapshot, from: FlowSnapshot, to: FlowSnapshot): FlowSnapshot {
  const nodes = revert(current.nodes, from.nodes, to.nodes)
  const ids = new Set(nodes.map((n) => n?.id))
  const had = new Set(current.edges.map((e) => e?.id))
  const edges = revert(current.edges, from.edges, to.edges).filter((e) => had.has(e?.id) || (ids.has(e.from) && ids.has(e.to)))
  return { nodes, edges }
}

export interface FlowHistory {
  /** Remember `before` as the state to return to. Entries with the same `key` within one second merge into one step. */
  record: (before: FlowSnapshot, label: string, now: number, key?: string, after?: FlowSnapshot) => void
  undo: (current: FlowSnapshot) => FlowStep | null
  redo: (current: FlowSnapshot) => FlowStep | null
  clear: () => void
  setLimit: (limit: number) => void
  readonly undoSize: number
  readonly redoSize: number
}

export function createHistory(limit: number): FlowHistory {
  let max = limit
  let past: Entry[] = []
  let future: Entry[] = []
  const trim = () => {
    if (past.length > max) past = past.slice(past.length - max)
    if (future.length > max) future = future.slice(future.length - max)
  }
  return {
    record(before, label, now, key, after) {
      const last = past[past.length - 1]
      future = []
      // a change made elsewhere between two steps must not become part of the merged step
      if (key && last && last.key === key && now - last.at < COALESCE_MS && (!after || same(last.after, before))) {
        last.at = now
        last.after = after
        return
      }
      past.push({ state: before, after, label, key, at: now })
      trim()
    },
    undo(current) {
      const entry = past.pop()
      if (!entry) return null
      const { state, after, label, at } = entry
      future.push(after ? { state, after, label, at } : { state: current, label, at })
      trim()
      return after ? { state, from: after, label } : { state, label }
    },
    redo(current) {
      const entry = future.pop()
      if (!entry) return null
      const { state, after, label, at } = entry
      past.push(after ? { state, after, label, at } : { state: current, label, at })
      trim()
      return after ? { state: after, from: state, label } : { state, label }
    },
    clear() {
      past = []
      future = []
    },
    setLimit(limit) {
      max = limit
      trim()
    },
    get undoSize() {
      return past.length
    },
    get redoSize() {
      return future.length
    },
  }
}
