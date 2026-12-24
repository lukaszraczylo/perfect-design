declare const __PD_VERSION__: string

/** Latest release tag at build time, without the `v`; empty when the build had no tags. */
export const LIBRARY_VERSION: string = typeof __PD_VERSION__ === 'string' ? __PD_VERSION__ : ''

export const RELEASES_URL = 'https://github.com/lukaszraczylo/perfect-design/releases'
