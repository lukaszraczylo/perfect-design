import { DEFAULT_MAX_DEPTH, DEFAULT_MAX_LENGTH, DEFAULT_MAX_PADDED_CELLS, type Block, type ParseOptions, type Root } from './ast'
import { parseBlocks, type Boundary } from './block'
import { limit, parseMarkdown } from './parse'

// A line that can start a reference definition, also inside a quote or a list. `a[0]: 1` in code is not one.
const DEFINITION = /(?:^|\n)[ \t]*(?:(?:>|[-+*]|\d{1,9}[.)])[ \t]*)*\[(?:\\[\s\S]|[^\\[\]]){1,999}\]:/

interface Kept {
  source: string
  blocks: Block[]
  budget: number
  maxDepth: number
  maxPaddedCells: number
}

/**
 * `parseMarkdown` for text that grows by appending: finished top-level blocks are kept (same objects) and only the rest is
 * parsed again. Text with a reference definition is parsed whole, because a definition changes earlier blocks.
 */
export function createStreamingParser(): (source: string, options?: ParseOptions) => Root {
  let kept: Kept | null = null
  return (source, options = {}) => {
    const maxLength = limit(options.maxLength, DEFAULT_MAX_LENGTH, 0, Number.MAX_SAFE_INTEGER)
    if (!options.streaming || options.inline || source.length > maxLength || DEFINITION.test(source)) {
      kept = null
      return parseMarkdown(source, options)
    }
    const maxDepth = limit(options.maxDepth, DEFAULT_MAX_DEPTH, 1, 100)
    const maxPaddedCells = limit(options.maxPaddedCells, DEFAULT_MAX_PADDED_CELLS, 0, Number.MAX_SAFE_INTEGER)
    const from: Kept =
      kept && kept.maxDepth === maxDepth && kept.maxPaddedCells === maxPaddedCells && source.startsWith(kept.source)
        ? kept
        : { source: '', blocks: [], budget: maxPaddedCells, maxDepth, maxPaddedCells }
    const rest = source.slice(from.source.length)
    try {
      let boundary: Boundary | undefined
      const root = parseBlocks(rest, { maxDepth, streaming: true, maxPaddedCells: from.budget }, (b) => (boundary = b))
      const children = [...from.blocks, ...root.children]
      kept = boundary
        ? { ...from, source: from.source + rest.slice(0, boundary.offset), blocks: children.slice(0, from.blocks.length + boundary.blocks), budget: boundary.budget }
        : from
      return { type: 'root', children }
    } catch {
      kept = null
      return parseMarkdown(source, options)
    }
  }
}
