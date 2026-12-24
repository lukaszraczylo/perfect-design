/** `base` with every non-empty label of `own` over it: a camelCase prefix wins over the capitalised one. */
export const preferOwn = <D extends Record<string, string>>(base: D, own: Record<string, string>): D =>
  ({ ...base, ...Object.fromEntries(Object.entries(own).filter(([, text]) => text)) }) as D
