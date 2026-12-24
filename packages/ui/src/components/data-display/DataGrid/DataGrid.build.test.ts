import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { compileScript, parse, registerTS } from 'vue/compiler-sfc'

describe('DataGrid production build', () => {
  it('declares a rowKey type that accepts a property name', () => {
    const filename = resolve(__dirname, 'DataGrid.vue')
    registerTS(() => createRequire(filename)('typescript'))
    const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })
    const { content } = compileScript(descriptor, {
      id: 'x',
      isProd: true,
      fs: { fileExists: existsSync, readFile: (file) => readFileSync(file, 'utf8') },
    })
    expect(content.match(/rowKey: \{[^}]*\}/)?.[0]).toContain('type: [String, Function]')
  })
})
