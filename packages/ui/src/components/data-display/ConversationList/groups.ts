export type ConversationGroupKey = 'today' | 'yesterday' | 'week' | 'month' | 'older'

const ORDER: readonly ConversationGroupKey[] = ['today', 'yesterday', 'week', 'month', 'older']
const DAY_MS = 86_400_000

function dayNumber(date: Date, format: Intl.DateTimeFormat): number {
  const parts = Object.fromEntries(format.formatToParts(date).map((p) => [p.type, Number(p.value)]))
  return Date.UTC(parts.year!, parts.month! - 1, parts.day!) / DAY_MS
}

function dayFormat(timeZone: string | undefined): Intl.DateTimeFormat {
  const options: Intl.DateTimeFormatOptions = { calendar: 'gregory', numberingSystem: 'latn', year: 'numeric', month: 'numeric', day: 'numeric' }
  try {
    return new Intl.DateTimeFormat('en', { ...options, timeZone })
  } catch {
    return new Intl.DateTimeFormat('en', options)
  }
}

/**
 * Buckets items by how many calendar days ago they changed, in `timeZone`. Groups come newest first and empty ones are
 * left out; items keep their order inside a group. Unreadable dates count as older.
 */
export function groupByDate<T extends { updatedAt: string | number | Date }>(items: readonly T[], now: Date, timeZone: string | undefined): { key: ConversationGroupKey; items: T[] }[] {
  const format = dayFormat(timeZone)
  const today = dayNumber(now, format)
  const buckets = new Map<ConversationGroupKey, T[]>()
  for (const item of items) {
    const date = new Date(item.updatedAt)
    const age = Number.isNaN(date.getTime()) ? Infinity : today - dayNumber(date, format)
    const key: ConversationGroupKey = age <= 0 ? 'today' : age === 1 ? 'yesterday' : age <= 7 ? 'week' : age <= 30 ? 'month' : 'older'
    buckets.set(key, [...(buckets.get(key) ?? []), item])
  }
  return ORDER.filter((key) => buckets.has(key)).map((key) => ({ key, items: buckets.get(key)! }))
}
