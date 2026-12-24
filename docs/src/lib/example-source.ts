import type { ExampleDoc } from '@ui/docs-types'

/** Names that `@perfect-design/ui` exports, by kind (generated/exports.json). */
export interface LibraryNames {
  components: string[]
  values: string[]
  types: string[]
}

const LIBRARY = '@perfect-design/ui'
const ICONS = '@fortawesome/free-solid-svg-icons'
const VUE = ['computed', 'defineAsyncComponent', 'defineComponent', 'h', 'markRaw', 'nextTick', 'onBeforeUnmount', 'onMounted', 'onUnmounted', 'reactive', 'ref', 'shallowRef', 'toRaw', 'useId', 'useTemplateRef', 'watch', 'watchEffect']
// Built from parts, so the SFC parser never sees a literal tag inside a string.
const OPEN = '<'

const NAMED_IMPORT = /^import (type )?\{([^}]*)\} from ['"]([^'"]+)['"];?[^\S\n]*\n?/gm
const split = (list: string) => list.split(',').map((name) => name.trim()).filter(Boolean)

/** Names used as identifiers: not inside a string or comment, not a member, not an object key. */
function identifiers(code: string): Set<string> {
  const text = code.replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, ' ')
  return new Set([...text.matchAll(/(?<![\w$.-])([A-Za-z_$][\w$]*)(?![\w$-]|\s*:(?!:))/g)].map((m) => m[1]))
}

function declarations(code: string): Set<string> {
  const names = [...code.matchAll(/\b(?:const|let|var|function|class|interface|type)\s+([A-Za-z_$][\w$]*)/g)].map((m) => m[1])
  for (const [, list] of code.matchAll(/\b(?:const|let|var)\s*[{[]([^}\]]*)[}\]]\s*=/g)) names.push(...split(list).map((name) => name.split(/[:=]/)[0].trim()))
  for (const [, name] of code.matchAll(/^import ([A-Za-z_$][\w$]*) from/gm)) names.push(name)
  return new Set(names)
}

/** One example as a complete single-file component, with every import it needs. */
export function exampleSource(example: Pick<ExampleDoc, 'code' | 'script'>, names: LibraryNames): string {
  const imports = new Map<string, Set<string>>()
  const add = (from: string, name: string) => imports.set(from, (imports.get(from) ?? new Set()).add(name))

  const script = (example.script ?? '')
    .replace(NAMED_IMPORT, (_, type: string | undefined, list: string, from: string) => {
      for (const name of split(list)) add(from, type ? `type ${name}` : name)
      return ''
    })
    .trim()
  const known = declarations(script)
  for (const list of imports.values()) for (const name of list) known.add(name.replace(/^type /, '').replace(/^.* as /, ''))

  for (const [, tag] of example.code.matchAll(/<([A-Z]\w*)/g)) if (names.components.includes(tag) && !known.has(tag)) add(LIBRARY, tag)
  const inTemplate = [...example.code.matchAll(/\bfa[A-Z]\w*/g)].map((m) => m[0])
  for (const name of new Set([...identifiers(script), ...inTemplate])) {
    if (known.has(name)) continue
    if (VUE.includes(name)) add('vue', name)
    else if (/^fa[A-Z]/.test(name)) add(ICONS, name)
    else if (names.values.includes(name) || names.components.includes(name)) add(LIBRARY, name)
    else if (names.types.includes(name)) add(LIBRARY, `type ${name}`)
  }

  const order = (from: string) => (from === 'vue' ? 0 : from === LIBRARY ? 2 : 1)
  const bare = (name: string) => name.replace(/^type /, '')
  const lines = [...imports]
    .sort(([a], [b]) => order(a) - order(b) || a.localeCompare(b))
    .map(([from, list]) => `import { ${[...list].sort((a, b) => bare(a).localeCompare(bare(b))).join(', ')} } from '${from}'`)
  // A closing tag inside a string ends the script block.
  const body = script.replace(/<\/script/gi, '<\\/script')
  const setup = [lines.join('\n'), body].filter(Boolean).join(body.startsWith('import ') ? '\n' : '\n\n')
  const template = `${OPEN}template>\n${example.code.replace(/^(?=.)/gm, '  ')}\n${OPEN}/template>`
  return setup ? `${OPEN}script setup lang="ts">\n${setup}\n${OPEN}/script>\n\n${template}` : template
}
