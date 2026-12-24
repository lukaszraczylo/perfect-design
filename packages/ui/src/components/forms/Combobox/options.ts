import type { FunctionalComponent } from 'vue'

/** What an option value can be. */
export type OptionValue = string | number

/** What "nothing selected" is for a value type: `null` for numbers, `''` (part of the type) for text. */
export type EmptyValue<V> = V extends number ? null : never

export const isOptionValue = (v: unknown): v is OptionValue => typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v))

/** Numbers are unique and non-empty when their text is, which is how the contract checks read them. */
export const contractValues = (options: unknown): unknown[] =>
  flattenOptions<{ value?: unknown } | null>(options).map((o) => (typeof o?.value === 'number' && Number.isFinite(o.value) ? String(o.value) : o?.value))

export interface OptionGroup<T> {
  /** Visible group heading. */
  label: string
  options: T[]
}

export interface ResolvedOptionGroup<T> {
  /** Heading, or `''` for options that belong to no group. */
  label: string
  options: T[]
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const isGroup = (v: unknown): boolean => isObject(v) && Array.isArray(v.options)

/**
 * Normalises a flat or grouped `options` array into ordered groups. An entry with an `options` array is a group; any
 * other entry joins the group named by its `group` key, or the unnamed group. Entries without a string `value` are
 * skipped and empty groups dropped.
 */
export function groupOptions<T extends { value: OptionValue; group?: string }>(options: unknown): ResolvedOptionGroup<T>[] {
  if (!Array.isArray(options)) return []
  const usable = (o: unknown): o is T => isObject(o) && isOptionValue(o.value)
  const out: ResolvedOptionGroup<T>[] = []
  const byLabel = new Map<string, ResolvedOptionGroup<T>>()
  for (const entry of options) {
    if (isGroup(entry)) {
      const { label, options: own } = entry as OptionGroup<T>
      out.push({ label: typeof label === 'string' ? label : '', options: own.filter(usable) })
    } else if (usable(entry)) {
      const label = typeof entry.group === 'string' ? entry.group.trim() : ''
      let found = byLabel.get(label)
      if (!found) {
        found = { label, options: [] }
        byLabel.set(label, found)
        out.push(found)
      }
      found.options.push(entry)
    }
  }
  return out.filter((g) => g.options.length > 0)
}

/** Every entry of a flat or grouped `options` array, unfiltered, for contract checks. */
export function flattenOptions<T>(options: unknown): T[] {
  if (!Array.isArray(options)) return []
  return options.flatMap((e) => (isGroup(e) ? (e as OptionGroup<T>).options : [e as T]))
}

/** The first `limit` options across all groups; groups left empty are dropped. */
export function limitGroups<G extends { options: unknown[] }>(groups: G[], limit: number | undefined): G[] {
  if (limit === undefined) return groups
  let left = limit
  const out: G[] = []
  for (const group of groups) {
    if (left <= 0) break
    const options = group.options.slice(0, left)
    left -= options.length
    out.push({ ...group, options })
  }
  return out
}

/** A positive whole render limit, or `undefined` for no limit. */
export const normalizeLimit = (limit: unknown): number | undefined =>
  typeof limit === 'number' && Number.isFinite(limit) && limit >= 1 ? Math.floor(limit) : undefined

/** Renders its slot without an element around it. */
export const PassThrough: FunctionalComponent = (_, { slots }) => slots.default?.()
