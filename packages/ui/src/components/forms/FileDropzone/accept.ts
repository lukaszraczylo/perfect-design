/** Whether a file matches a native `accept` list: MIME types, wildcards (`image/*`) and extensions. An empty list takes every file. */
export function matchesAccept(file: File, accept: string | undefined): boolean {
  const tokens = (accept ?? '')
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
  if (!tokens.length) return true
  const name = file.name.toLowerCase()
  const mime = (file.type || '').split(';')[0]!.trim().toLowerCase()
  return tokens.some((t) => {
    if (t === '*/*') return true
    if (t.startsWith('.')) return name.endsWith(t)
    if (t.endsWith('/*')) return mime.startsWith(t.slice(0, -1))
    return mime === t
  })
}
