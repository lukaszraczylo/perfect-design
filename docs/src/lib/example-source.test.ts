import { parse } from 'vue/compiler-sfc'
import { describe, expect, it } from 'vitest'
import type { ComponentDoc } from '@ui/docs-types'
import names from '@/generated/exports.json'
import { exampleSource } from './example-source'

const source = (code: string, script?: string) => exampleSource({ code, script }, names)

describe('exampleSource', () => {
  it('imports the components of the template, parts included', () => {
    expect(source('<Card><CardHeader>Sample</CardHeader></Card>')).toBe(
      `<script setup lang="ts">\nimport { Card, CardHeader } from '@perfect-design/ui'\n</script>\n\n<template>\n  <Card><CardHeader>Sample</CardHeader></Card>\n</template>`,
    )
  })

  it('imports Vue functions, icons, stores and types that the script uses', () => {
    const text = source('<Icon :icon="faCheck" /><Button @click="toast.success(name)">Save</Button>', `const name = ref('x')\nconst toast = useToastStore()\nconst columns: DataTableColumn[] = []`)
    expect(text).toContain("import { ref } from 'vue'")
    expect(text).toContain("import { faCheck } from '@fortawesome/free-solid-svg-icons'")
    expect(text).toContain("import { Button, type DataTableColumn, Icon, useToastStore } from '@perfect-design/ui'")
  })

  it('merges imports that the script already has', () => {
    const text = source('<Button :icon="faPlus" />', `import { faPlus } from '@fortawesome/free-solid-svg-icons'\nimport { ref, computed } from 'vue'\n\nconst a = ref(1)`)
    expect(text.match(/import /g)).toHaveLength(3)
    expect(text).toContain("import { computed, ref } from 'vue'")
  })

  it('ignores names in strings, comments, members and keys, and names the script declares', () => {
    const text = source('<p>{{ a }}</p>', `// ref and Button\nconst a = { ref: 'computed', b: x.watch }\nfunction reactive() {}\nreactive()`)
    expect(text).not.toContain('import')
  })

  it('leaves a template without components without a script', () => {
    expect(source('<p>Sample</p>')).toBe('<template>\n  <p>Sample</p>\n</template>')
  })

  it('gives every example of the library a source that parses', async () => {
    const docs = import.meta.glob<{ default: ComponentDoc }>('../../../packages/ui/src/components/**/*.docs.ts')
    const broken: string[] = []
    for (const load of Object.values(docs)) {
      const doc = (await load()).default
      for (const example of doc.examples) {
        const text = exampleSource(example, names)
        const { errors, descriptor } = parse(text)
        const bound = [...text.matchAll(/^import \{ (.*) \} from/gm)].flatMap((m) => m[1].split(', ').map((n) => n.replace(/^type /, '')))
        if (errors.length || !descriptor.template || new Set(bound).size !== bound.length) broken.push(`${doc.name}: ${example.title}`)
      }
    }
    expect(broken).toEqual([])
  }, 30_000)
})
