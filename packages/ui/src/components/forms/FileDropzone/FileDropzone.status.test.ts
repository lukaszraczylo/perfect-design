import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, reactive } from 'vue'
import FileDropzone from './FileDropzone.vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'

let wrapper: VueWrapper | undefined
afterEach(() => wrapper?.unmount())

const file = (name: string, size = 10) => new File([new Uint8Array(size)], name)
const rows = () => wrapper!.findAll('[data-slot=file-dropzone-item]')

describe('FileDropzone per-file progress and status', () => {
  it('adds nothing to the rows without fileState', () => {
    wrapper = mount(FileDropzone, { props: { modelValue: [file('a.txt')] } })
    expect(wrapper.find('[data-slot=file-dropzone-file-status]').exists()).toBe(false)
    expect(wrapper.find('[role=progressbar]').exists()).toBe(false)
  })

  it('shows status, progress and error per file, and announces a change', async () => {
    const a = file('a.txt')
    const b = file('b.txt')
    const state = reactive<Record<string, { status: string; progress?: number; error?: string }>>({ 'a.txt': { status: 'uploading', progress: 40 } })
    wrapper = mount(FileDropzone, { props: { multiple: true, modelValue: [a, b], fileState: (f: File) => state[f.name] as never } })
    expect(rows()[0].find('[data-slot=file-dropzone-file-status]').text()).toBe('Uploading')
    const bar = rows()[0].find('[role=progressbar]')
    expect(bar.attributes('aria-valuenow')).toBe('40')
    expect(rows()[1].find('[data-slot=file-dropzone-file-status]').exists()).toBe(false)
    state['a.txt'] = { status: 'error', error: 'Server said no' }
    await flushPromises()
    expect(rows()[0].find('[data-slot=file-dropzone-file-status]').text()).toBe('Upload failed')
    expect(rows()[0].find('[data-slot=file-dropzone-file-error]').text()).toBe('Server said no')
    expect(wrapper.find('[data-slot=file-dropzone-status]').text()).toBe('a.txt: Upload failed')
  })

  it('takes translated labels from a ConfigProvider', () => {
    wrapper = mount(
      defineComponent(() => () =>
        h(ConfigProvider, { labels: { 'fileDropzone.done': 'Fertig' } }, { default: () => h(FileDropzone, { modelValue: [file('a.txt')], fileState: () => ({ status: 'done' as const }) }) }),
      ),
    )
    expect(wrapper.find('[data-slot=file-dropzone-file-status]').text()).toBe('Fertig')
  })
})

describe('FileDropzone units', () => {
  const text = (locale?: string) =>
    mount({ render: () => h(ConfigProvider, { locale }, { default: () => h(FileDropzone, { modelValue: [file('a.txt', 2048)] }) }) }).text()

  it('keeps KB without a locale', () => expect(text()).toContain('2 KB'))
  it('follows the locale', () => {
    expect(text('en')).toContain('2 kB')
    expect(text('fr')).toMatch(/2\sko/)
  })
})
