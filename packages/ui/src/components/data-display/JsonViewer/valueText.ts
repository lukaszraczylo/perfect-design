/** Text for "copy value": strings as they are, containers as indented JSON with Map, Set, bigint and cycles made readable. */
export function valueText(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value !== 'object' || value === null) return String(value)
  if (value instanceof Error) return `${value.name}: ${value.message}`
  // Ancestors of the value being visited: `source` as found, `written` as serialised (the replacer's `this`).
  const open: { source: unknown; written: unknown }[] = []
  return JSON.stringify(
    value,
    function (this: unknown, _key: string, item: unknown) {
      if (typeof item === 'bigint') return item.toString()
      if (typeof item !== 'object' || item === null) return item
      while (open.length && open[open.length - 1]!.written !== this) open.pop()
      if (open.some((a) => a.source === item)) return '[Circular]'
      const written = item instanceof Map ? Object.fromEntries(item) : item instanceof Set ? [...item] : item
      open.push({ source: item, written })
      return written
    },
    2,
  )
}
