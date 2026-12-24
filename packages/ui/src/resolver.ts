import { COMPONENT_NAMES } from './component-names'

export interface PerfectDesignResolverOptions {
  /** Prefix of the tags in your templates: `Pd` turns `<PdButton>` into `Button`. */
  prefix?: string
}

const names = new Set<string>(COMPONENT_NAMES)

/** Resolver for `unplugin-vue-components`: imports the components that your templates use. */
export function PerfectDesignResolver({ prefix = '' }: PerfectDesignResolverOptions = {}) {
  return {
    type: 'component' as const,
    resolve(tag: string) {
      if (!tag.startsWith(prefix)) return undefined
      const name = tag.slice(prefix.length)
      return names.has(name) ? { name, from: '@perfect-design/ui' } : undefined
    },
  }
}
