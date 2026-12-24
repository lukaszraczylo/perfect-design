/** Browsers ignore control characters and spaces while they read a scheme, so `java\tscript:` runs. */
// eslint-disable-next-line no-control-regex
const IGNORED = /[\u0000-\u0020\u007f-\u009f]/g
const SCRIPT_SCHEME = /^(?:javascript|vbscript|data):/i

/**
 * Returns the URL, or `undefined` when it is empty or would run or embed code (`javascript:`, `vbscript:`, `data:`).
 * For links built from data. App schemes such as `slack:` pass; use `sanitizeUrl` for untrusted Markdown.
 */
export function safeHref(url: unknown): string | undefined {
  if (typeof url !== 'string' || !url.trim()) return undefined
  return SCRIPT_SCHEME.test(url.replace(IGNORED, '')) ? undefined : url
}
