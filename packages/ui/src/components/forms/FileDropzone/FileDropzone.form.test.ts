import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import FileDropzone from './FileDropzone.vue'
import Field from '../Field/Field.vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'

const drop = (w: ReturnType<typeof mount>, ...files: File[]) => w.find('[data-slot=file-dropzone-area]').trigger('drop', { dataTransfer: { files } })

describe('FileDropzone in a form', () => {
  it('empties the list on reset and emits it', async () => {
    const Host = defineComponent({
      data: () => ({ v: [] as File[] }),
      render() {
        return h('form', [h(FileDropzone, { modelValue: this.v, 'onUpdate:modelValue': (v: File[]) => (this.v = v) })])
      },
    })
    const w = mount(Host, { attachTo: document.body })
    await drop(w, new File(['x'], 'doc.txt'))
    expect(w.vm.v).toHaveLength(1)
    ;(w.element as HTMLFormElement).reset()
    await new Promise((r) => setTimeout(r))
    await flushPromises()
    expect(w.vm.v).toEqual([])
    expect(w.find('[data-slot=file-dropzone-list]').exists()).toBe(false)
    w.unmount()
  })

  it('shows the native validation message in the Field', async () => {
    const original = Element.prototype.matches
    const spy = vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
      return selector === ':user-invalid' ? true : original.call(this, selector)
    })
    const w = mount({ render: () => h(Field, { label: 'File', required: true }, { default: () => h(FileDropzone) }) })
    const input = w.find('input[type=file]')
    Object.defineProperty(input.element, 'validationMessage', { value: 'Please select a file.' })
    await input.trigger('invalid')
    await nextTick()
    expect(w.find('[data-slot=field-error]').text()).toBe('Please select a file.')
    spy.mockRestore()
  })
})

describe('FileDropzone file sizes', () => {
  const hint = (locale?: string) =>
    mount({ render: () => h(ConfigProvider, { locale }, { default: () => h(FileDropzone, { maxSize: 1.4 * 1024 * 1024 }) }) }).text()

  it('uses the decimal separator of the ConfigProvider locale', () => {
    expect(hint('de-DE')).toContain('Up to 1,4 MB')
    expect(hint()).toContain('Up to 1.4 MB')
  })
})
