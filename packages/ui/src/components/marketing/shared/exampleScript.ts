import { isReactive, isRef } from 'vue'
import type { ExampleDoc } from '../../../docs-types'

export interface ScriptOptions {
  /** Type annotation per state key, for values that TypeScript cannot infer well enough. */
  types?: Record<string, string>
  /** Full declaration per state key, for functions and values that a literal cannot express. */
  source?: Record<string, string>
  /** Module to import from when a state key is itself an icon. */
  icons?: string
}

const WIDTH = 120

const isIcon = (value: unknown): value is { iconName: string } => typeof value === 'object' && value !== null && 'iconName' in value && 'prefix' in value
const iconExport = (icon: { iconName: string }) => `fa${icon.iconName.replace(/(^|-)(\w)/g, (_, _dash, letter: string) => letter.toUpperCase())}`
const quote = (text: string) => `'${JSON.stringify(text).slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'")}'`

function printer() {
  const images = new Map<string, string>()
  const text = (value: string) => {
    if (!value.startsWith('data:image/')) return quote(value)
    // Generated pictures are unreadable as source, so the code names a file for the reader to supply.
    if (!images.has(value)) images.set(value, `/sample-${images.size + 1}.svg`)
    return quote(images.get(value)!)
  }
  const literal = (value: unknown, indent: number, lead: number): string => {
    if (typeof value === 'string') return text(value)
    if (typeof value === 'number') return Number.isNaN(value) ? 'Number.NaN' : String(value)
    if (value === null || typeof value !== 'object') return String(value)
    if (isIcon(value)) return iconExport(value)
    const list = Array.isArray(value)
    const entries: [string, unknown][] = list ? value.map((item) => ['', item]) : Object.entries(value).filter(([, item]) => item !== undefined)
    if (!entries.length) return list ? '[]' : '{}'
    const [open, close] = list ? ['[', ']'] : ['{ ', ' }']
    const label = (key: string) => (list ? '' : `${/^[A-Za-z_$][\w$]*$/.test(key) ? key : quote(key)}: `)
    const inline = `${open}${entries.map(([key, item]) => label(key) + literal(item, indent, 0)).join(', ')}${close}`
    if (lead + inline.length <= WIDTH && !inline.includes('\n')) return inline
    const pad = ' '.repeat(indent + 2)
    const lines = entries.map(([key, item]) => `${pad}${label(key)}${literal(item, indent + 2, pad.length + label(key).length)},`)
    return `${open.trim()}\n${lines.join('\n')}\n${' '.repeat(indent)}${close.trim()}`
  }
  return literal
}

/** The display script for an example's state, so the Code tab holds the same data as the live demo. */
export function stateScript(state: Record<string, unknown>, { types = {}, source = {}, icons }: ScriptOptions = {}): string {
  const literal = printer()
  const imports: string[] = []
  const lines: string[] = []
  for (const [key, value] of Object.entries(state)) {
    const type = types[key]
    if (source[key]) lines.push(source[key])
    else if (typeof value === 'function') throw new Error(`stateScript: give the source of the function "${key}"`)
    else if (isIcon(value) && iconExport(value) === key) imports.push(key)
    else if (isRef(value)) lines.push(`const ${key} = ref${type ? `<${type}>` : ''}(${literal(value.value, 0, 20)})`)
    else {
      const head = `const ${key}${type ? `: ${type}` : ''} = `
      lines.push(head + (isReactive(value) ? `reactive(${literal(value, 0, head.length + 10)})` : literal(value, 0, head.length)))
    }
  }
  if (imports.length) {
    if (!icons) throw new Error(`stateScript: give the module of the icons ${imports.join(', ')}`)
    lines.unshift(`import { ${imports.join(', ')} } from '${icons}'`)
  }
  return lines.join('\n')
}

/** Gives every example that has state a complete `script` built from that state. */
export function withScripts(examples: ExampleDoc[], options: ScriptOptions = {}): ExampleDoc[] {
  return examples.map((example) => (example.state ? { ...example, script: stateScript(example.state(), options) } : example))
}
