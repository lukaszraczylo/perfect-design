// Consumer bundlers replace `process.env.NODE_ENV`; Vite's own env would be frozen to production by the library build.
declare const process: { env: { NODE_ENV?: string } }

/** Development builds warn about misuse; production builds (and unknown bundlers) stay silent. */
export function isDev(): boolean {
  try {
    return process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test'
  } catch {
    return false
  }
}
