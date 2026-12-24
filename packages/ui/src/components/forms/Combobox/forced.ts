// Forced colours drop backgrounds, so the highlighted option is repainted with the system pair.
export const forcedHighlighted =
  'forced-colors:data-[highlighted]:forced-color-adjust-none forced-colors:data-[highlighted]:bg-[Highlight] forced-colors:data-[highlighted]:text-[HighlightText]'

export const forcedActive =
  'forced-colors:data-[active]:forced-color-adjust-none forced-colors:data-[active]:bg-[Highlight] forced-colors:data-[active]:text-[HighlightText]'

/** Value of the "Create" row; a NUL cannot come from a text option. */
export const CREATE_VALUE = '\u0000create'

/** The trimmed term when no option already has it as its label, else `''`. */
export function creatableText(term: string, labels: string[]): string {
  const text = term.trim()
  return text && !labels.some((label) => String(label).toLowerCase() === text.toLowerCase()) ? text : ''
}
