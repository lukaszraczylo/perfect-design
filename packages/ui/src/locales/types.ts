import type { CONFIG_LABEL_KEYS } from '../components/layout/ConfigProvider/labelKeys'
import type { ConfigLabels } from '../components/layout/ConfigProvider/config'

type Name<N extends string> = N extends `${infer Base}*` ? Base : N

/** A complete locale pack: every built-in string, plus the plural forms its language uses. */
export type LocaleLabels = ConfigLabels &
  Record<{ [P in keyof typeof CONFIG_LABEL_KEYS]: `${P}.${Name<(typeof CONFIG_LABEL_KEYS)[P][number]>}` }[keyof typeof CONFIG_LABEL_KEYS], string>
