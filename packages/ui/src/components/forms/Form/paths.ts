import { toRaw } from 'vue'

/** Dot paths into form values (`address.city`, `items.0.name`) and the copy and compare rules for those values. */

// A path can come from a server response, so it must never walk into a prototype.
const UNSAFE = new Set(['__proto__', 'prototype', 'constructor'])

const isPlain = (value: unknown): value is Record<string, unknown> => {
  if (!value || typeof value !== 'object') return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

const isSet = (value: unknown): value is Set<unknown> => value instanceof Set && Object.getPrototypeOf(value) === Set.prototype
const isMap = (value: unknown): value is Map<unknown, unknown> => value instanceof Map && Object.getPrototypeOf(value) === Map.prototype

/** Copies arrays, plain objects, dates, sets and maps. Files and class instances are kept by reference, without Vue's proxy. */
export function cloneValue<T>(value: T): T {
  if (Array.isArray(value)) return value.map(cloneValue) as T
  if (value instanceof Date) return new Date(value.getTime()) as T
  if (isSet(value)) return new Set([...value].map(toRaw)) as T
  if (isMap(value)) return new Map([...value].map(([key, item]) => [toRaw(key), cloneValue(item)])) as T
  if (!isPlain(value)) return toRaw(value)
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, cloneValue(item)])) as T
}

export function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (a instanceof Date) return b instanceof Date && a.getTime() === b.getTime()
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((item, i) => sameValue(item, b[i]))
  if (isSet(a)) return isSet(b) && a.size === b.size && [...a].every((item) => b.has(item))
  if (isMap(a)) return isMap(b) && a.size === b.size && [...a].every(([key, item]) => b.has(key) && sameValue(item, b.get(key)))
  if (!isPlain(a) || !isPlain(b)) return toRaw(a) === toRaw(b)
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((key) => key in b && sameValue(a[key], b[key]))
}

export function getPath(source: unknown, path: string): unknown {
  let node = source
  for (const key of path.split('.')) {
    if (!node || typeof node !== 'object' || UNSAFE.has(key)) return undefined
    node = (node as Record<string, unknown>)[key]
  }
  return node
}

/** Creates the objects or arrays that are missing on the way. */
export function setPath(target: object, path: string, value: unknown): void {
  const keys = path.split('.')
  if (keys.some((key) => UNSAFE.has(key))) return
  let node = target as Record<string, unknown>
  keys.slice(0, -1).forEach((key, i) => {
    if (!node[key] || typeof node[key] !== 'object') node[key] = /^\d+$/.test(keys[i + 1]!) ? [] : {}
    node = node[key] as Record<string, unknown>
  })
  node[keys[keys.length - 1]!] = value
}

/** The path of every value, containers included. */
export function allPaths(value: unknown, prefix = ''): string[] {
  const entries = Array.isArray(value) || isPlain(value) ? Object.entries(value) : []
  return [...(prefix ? [prefix] : []), ...entries.flatMap(([key, item]) => allPaths(item, prefix ? `${prefix}.${key}` : key))]
}
