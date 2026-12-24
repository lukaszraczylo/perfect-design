import { describe, expect, it } from 'vitest'
import type { ComponentDoc } from '../../packages/ui/src/docs-types'
import { renderFull, renderIndex, navEntry } from '../../scripts/generate-llms'

const doc: ComponentDoc = {
  name: 'SamplePicker',
  group: 'forms',
  subgroup: 'Choice',
  summary: 'Sample component.',
  description: 'Sample component.',
  props: [],
  parts: [{ name: 'SamplePickerItem', description: 'One option.', props: [{ name: 'value', type: 'string', required: true, description: 'Option value.' }] }],
  examples: [{ title: 'Basic', code: '<SamplePicker />' }],
}

describe('machine-readable docs', () => {
  it.each([['llms.txt', renderIndex([doc])], ['llms-full.txt', renderFull([doc])]])('%s explains how to set an app up', (_name, text) => {
    expect(text).toContain('## Setup')
    for (const needle of ['pnpm add', 'pinia', '@import "@perfect-design/ui/theme.css"', '@source "../node_modules/@perfect-design/ui/dist"', 'createPinia', 'configureStrictMode', 'themeBootScript']) {
      expect(text).toContain(needle)
    }
  })

  it('marks required props of compound parts', () => {
    expect(renderFull([doc])).toContain('    - value*: string')
  })

  it('lists part names in the navigation index, so the site search finds them', () => {
    expect(navEntry(doc, 'x.docs.ts').partNames).toEqual(['SamplePickerItem'])
  })
})
