/** One position of a mask: a literal character, or a slot that accepts one typed character. */
export type MaskToken = { literal: string; test?: undefined } | { literal?: undefined; test: RegExp }

const SLOTS: Record<string, RegExp> = { '#': /\p{Nd}/u, A: /\p{L}/u, '*': /[\p{L}\p{Nd}]/u }

/** `#` is a digit, `A` a letter, `*` either; `\` makes the next character a literal; anything else is a literal. */
export function parseMask(mask: string): MaskToken[] {
  const chars = Array.from(mask ?? '')
  const tokens: MaskToken[] = []
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] === '\\' && i + 1 < chars.length) tokens.push({ literal: chars[++i] })
    else tokens.push(SLOTS[chars[i]] ? { test: SLOTS[chars[i]] } : { literal: chars[i] })
  }
  return tokens
}

/** Fits raw characters into the slots. `shown` lines up with `tokens`, one character per token. */
export function applyMask(raw: string, tokens: MaskToken[]): { raw: string; shown: string; complete: boolean } {
  const input = Array.from(raw)
  let at = 0
  let taken = ''
  let shown = ''
  // Literals wait for the next typed character, so Backspace never fights an added one.
  let pending = ''
  for (const token of tokens) {
    if (!token.test) {
      pending += token.literal
      continue
    }
    while (at < input.length && !token.test.test(input[at])) at++
    if (at >= input.length) return { raw: taken, shown, complete: false }
    taken += input[at]
    shown += pending + input[at++]
    pending = ''
  }
  return taken ? { raw: taken, shown: shown + pending, complete: true } : { raw: '', shown: '', complete: false }
}

/** The raw characters of typed or pasted text, which may hold some, all or none of the literals. */
export function readMask(text: string, tokens: MaskToken[]): string {
  let at = 0
  let raw = ''
  for (const char of text) {
    while (at < tokens.length) {
      const token = tokens[at]
      if (!token.test) {
        at++
        if (token.literal === char) break
        continue
      }
      if (token.test.test(char)) {
        raw += char
        at++
      }
      break
    }
  }
  return raw
}

/** Caret position in `shown` after the first `count` raw characters. */
export function caretAfter(shown: string, tokens: MaskToken[], count: number): number {
  const chars = Array.from(shown)
  let seen = 0
  let offset = 0
  for (let i = 0; i < chars.length; i++) {
    if (tokens[i]?.test) {
      if (count === 0) return offset
      seen++
    }
    offset += chars[i].length
    if (count > 0 && seen === count) return offset
  }
  return offset
}
