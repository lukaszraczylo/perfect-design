import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import { configureStrictMode } from '../../../lib/contract'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import PromptAttachments from '../PromptAttachments/PromptAttachments.vue'
import PromptInput from './PromptInput.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  configureStrictMode('off')
  vi.restoreAllMocks()
})

function make(props: Record<string, unknown> = {}, slots: Record<string, () => unknown> = {}) {
  wrapper = mount(PromptInput, { props, attrs: { 'aria-label': 'Message' }, slots: slots as never, attachTo: document.body })
  return wrapper
}

const file = (name: string, type = 'text/plain', size = 3) => new File([new Uint8Array(size)], name, { type })
const textarea = () => wrapper!.find('textarea').element
const root = () => wrapper!.find('[data-slot=prompt-input]').element as HTMLElement
const attach = () => wrapper!.find('[data-slot=prompt-input-attach-button]')
const picker = () => wrapper!.find<HTMLInputElement>('[data-slot=prompt-input-file]')
const overlay = () => wrapper!.find('[data-slot=prompt-input-drop]')
const status = () => wrapper!.find('[data-slot=prompt-input-attach-status]')
const send = () => wrapper!.find('[data-slot=prompt-input-submit]')
const attached = () => (wrapper!.emitted('attach') ?? []).map((a) => (a as [File[]])[0])
const rejected = () => (wrapper!.emitted('reject') ?? []).map((a) => (a as [{ file: File; reason: string }[]])[0])
const names = (files: File[] | undefined) => files?.map((f) => f.name)

async function paste(files: File[], text = '', target: Element = textarea()) {
  const e = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(e, 'clipboardData', { value: { files, getData: (t: string) => (t === 'text/plain' ? text : '') } })
  target.dispatchEvent(e)
  await flushPromises()
  return e
}

interface DragInit {
  files?: File[]
  types?: string[]
  items?: unknown[]
  relatedTarget?: EventTarget | null
}
async function drag(type: string, { files = [], types = ['Files'], items, relatedTarget = null }: DragInit = {}, target: EventTarget = textarea()) {
  const e = new Event(type, { bubbles: true, cancelable: true })
  const dataTransfer = { files, types, items, dropEffect: 'copy' }
  Object.defineProperty(e, 'dataTransfer', { value: dataTransfer })
  Object.defineProperty(e, 'relatedTarget', { value: relatedTarget })
  target.dispatchEvent(e)
  await flushPromises()
  return Object.assign(e, { dt: dataTransfer })
}

describe('PromptInput attachments are opt-in', () => {
  it('renders nothing new and leaves paste, drag and drop alone by default', async () => {
    make()
    for (const slot of ['attach', 'attach-button', 'file', 'drop', 'attach-status']) expect(wrapper!.find(`[data-slot=prompt-input-${slot}]`).exists()).toBe(false)
    expect(root().classList.contains('relative')).toBe(false)
    expect((await paste([file('a.txt')])).defaultPrevented).toBe(false)
    for (const type of ['dragenter', 'dragover', 'drop']) expect((await drag(type, { files: [file('a.txt')] })).defaultPrevented).toBe(false)
    expect(root().hasAttribute('data-dragging')).toBe(false)
    expect(wrapper!.emitted('attach')).toBeUndefined()
    expect(wrapper!.emitted('reject')).toBeUndefined()
  })
})

describe('PromptInput paste', () => {
  it('emits pasted files and takes over the event', async () => {
    make({ attachable: true })
    const e = await paste([file('notes.txt')])
    expect(e.defaultPrevented).toBe(true)
    expect(names(attached()[0])).toEqual(['notes.txt'])
  })
  it('never intercepts a paste with only text', async () => {
    make({ attachable: true })
    expect((await paste([], 'hello')).defaultPrevented).toBe(false)
    expect(attached()).toEqual([])
  })
  it('keeps the text paste when the clipboard has text and an image', async () => {
    make({ attachable: true })
    const e = await paste([file('image.png', 'image/png')], 'Sample cell 1\tSample cell 2')
    expect(e.defaultPrevented).toBe(false)
    expect(attached()).toEqual([])
    expect(status().text()).toBe('')
  })
  it('attaches when the text is only the names of the files (a copied file)', async () => {
    make({ attachable: true, multiple: true })
    const e = await paste([file('a.txt'), file('b.txt')], 'a.txt\r\nb.txt\n')
    expect(e.defaultPrevented).toBe(true)
    expect(names(attached()[0])).toEqual(['a.txt', 'b.txt'])
  })
  it('gives pasted screenshots distinct names, in one paste and across pastes', async () => {
    make({ attachable: true, multiple: true })
    await paste([file('image.png', 'image/png'), file('image.png', 'image/png')])
    await paste([file('image.jpeg', 'image/jpeg')])
    expect(names(attached()[0])).toEqual(['pasted-image-1.png', 'pasted-image-2.png'])
    expect(names(attached()[1])).toEqual(['pasted-image-3.jpeg'])
    expect(attached()[0]![0]!.type).toBe('image/png')
  })
  it('leaves an event that another listener already handled', async () => {
    wrapper = mount(PromptInput, { props: { attachable: true }, attrs: { 'aria-label': 'Message', onPaste: (e: Event) => e.preventDefault() }, attachTo: document.body })
    await paste([file('a.txt')])
    expect(attached()).toEqual([])
  })
})

describe('PromptInput validation', () => {
  it('rejects by type and size with a reason, a message and an error event', async () => {
    make({ attachable: true, multiple: true, accept: 'image/*,.pdf', maxSize: 10 })
    await paste([file('a.txt'), file('big.png', 'image/png', 20), file('ok.pdf', 'application/pdf')])
    expect(names(attached()[0])).toEqual(['ok.pdf'])
    expect(rejected()[0]!.map((r) => [r.file.name, r.reason])).toEqual([
      ['a.txt', 'type'],
      ['big.png', 'size'],
    ])
    const message = (wrapper!.emitted('error')![0] as [string])[0]
    expect(message).toBe('a.txt: file type not allowed. big.png: larger than 10 byte')
  })
  it('keeps one file per action unless multiple', async () => {
    make({ attachable: true, fileCount: 4 })
    await paste([file('a.txt'), file('b.txt')])
    expect(names(attached()[0])).toEqual(['a.txt'])
    expect(rejected()[0]![0]!.reason).toBe('count')
    expect((wrapper!.emitted('error')![0] as [string])[0]).toBe('Only one file is allowed')
  })
  it('counts the files the app already holds toward maxFiles', async () => {
    make({ attachable: true, multiple: true, maxFiles: 3, fileCount: 2 })
    await paste([file('a.txt'), file('b.txt')])
    expect(names(attached()[0])).toEqual(['a.txt'])
    expect((wrapper!.emitted('error')![0] as [string])[0]).toBe('At most 3 files are allowed')
    await wrapper!.setProps({ fileCount: 3 })
    await paste([file('c.txt')])
    expect(attached()).toHaveLength(1)
    expect(rejected()[1]![0]!.reason).toBe('count')
  })
})

describe('PromptInput drop', () => {
  it('shows a drop state with text, then emits and clears on drop', async () => {
    make({ attachable: true })
    expect((await drag('dragenter')).defaultPrevented).toBe(true)
    const over = await drag('dragover')
    expect(over.defaultPrevented).toBe(true)
    expect(over.dt.dropEffect).toBe('copy')
    expect(root().hasAttribute('data-dragging')).toBe(true)
    expect(overlay().text()).toBe('Drop files to attach')
    expect(overlay().classes()).toContain('pointer-events-none')
    const e = await drag('drop', { files: [file('a.txt')] })
    expect(e.defaultPrevented).toBe(true)
    expect(names(attached()[0])).toEqual(['a.txt'])
    expect(overlay().exists()).toBe(false)
    expect(root().hasAttribute('data-dragging')).toBe(false)
  })
  it('leaves a drag of text alone', async () => {
    make({ attachable: true })
    for (const type of ['dragenter', 'dragover', 'drop']) expect((await drag(type, { types: ['text/plain'] })).defaultPrevented).toBe(false)
    expect(overlay().exists()).toBe(false)
  })
  it('stays while the pointer moves over children and clears on leave', async () => {
    make({ attachable: true })
    await drag('dragenter')
    await drag('dragleave', { relatedTarget: send().element })
    expect(overlay().exists()).toBe(true)
    await drag('dragleave', { relatedTarget: document.body })
    expect(overlay().exists()).toBe(false)
    await drag('dragenter')
    await drag('dragleave')
    expect(overlay().exists()).toBe(false)
  })
  it('clears on Escape, on a drag that ends elsewhere and on a drop elsewhere', async () => {
    make({ attachable: true })
    await drag('dragenter')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(overlay().exists()).toBe(false)
    for (const type of ['dragend', 'drop']) {
      await drag('dragenter')
      await drag(type, {}, document.body)
      expect(overlay().exists()).toBe(false)
    }
  })
  it('removes its window listeners on unmount', async () => {
    const add = vi.spyOn(window, 'addEventListener')
    const remove = vi.spyOn(window, 'removeEventListener')
    make({ attachable: true })
    await drag('dragenter')
    wrapper!.unmount()
    wrapper = undefined
    for (const type of ['keydown', 'dragend', 'drop']) {
      const listener = add.mock.calls.find((c) => c[0] === type)![1]
      expect(remove.mock.calls.some((c) => c[0] === type && c[1] === listener)).toBe(true)
    }
  })
  it('ignores folders', async () => {
    make({ attachable: true, multiple: true })
    const entry = (isDirectory: boolean, f: File | null) => ({ kind: 'file', webkitGetAsEntry: () => ({ isDirectory }), getAsFile: () => f })
    await drag('drop', { files: [file('folder', ''), file('a.txt')], items: [entry(true, file('folder', '')), entry(false, file('a.txt')), { kind: 'string' }] })
    expect(names(attached()[0])).toEqual(['a.txt'])
    const only = await drag('drop', { files: [file('folder', '')], items: [entry(true, null)] })
    expect(only.defaultPrevented).toBe(true)
    expect(attached()).toHaveLength(1)
    expect(wrapper!.emitted('reject')).toBeUndefined()
  })
  it('does not handle a drop that a child already took', async () => {
    make({ attachable: true }, { header: () => h('div', { id: 'zone', onDrop: (e: Event) => e.preventDefault() }) })
    await drag('dragenter')
    await drag('drop', { files: [file('a.txt')] }, document.getElementById('zone')!)
    expect(attached()).toEqual([])
    expect(overlay().exists()).toBe(false)
  })
})

describe('PromptInput attach button', () => {
  it('is a named button that opens the picker, with accept and multiple passed on', async () => {
    make({ attachable: true, accept: '.pdf', multiple: true })
    expect(attach().element.tagName).toBe('BUTTON')
    expect(attach().attributes('aria-label')).toBe('Attach files')
    expect(picker().attributes('accept')).toBe('.pdf')
    expect(picker().attributes('multiple')).toBeDefined()
    expect(picker().attributes('name')).toBeUndefined()
    const click = vi.spyOn(picker().element, 'click').mockImplementation(() => {})
    await attach().trigger('click')
    expect(click).toHaveBeenCalledOnce()
  })
  it('keeps the attach slot beside it', () => {
    make({ attachable: true }, { attach: () => h('span', 'extra') })
    expect(wrapper!.find('[data-slot=prompt-input-attach]').text()).toBe('extra')
    expect(attach().exists()).toBe(true)
  })
  it('accepts the same file twice in a row', async () => {
    make({ attachable: true })
    const f = file('a.txt')
    const input = picker().element
    Object.defineProperty(input, 'files', { configurable: true, value: [f] })
    let value = 'C:\\fakepath\\a.txt'
    Object.defineProperty(input, 'value', { configurable: true, get: () => value, set: (v: string) => (value = v) })
    await picker().trigger('change')
    expect(value).toBe('')
    await picker().trigger('change')
    expect(attached()).toHaveLength(2)
  })
})

describe('PromptInput blocked states', () => {
  it.each([{ disabled: true }, { readonly: true }])('attaches nothing while %o and still stops the browser opening the file', async (state) => {
    make({ attachable: true, ...state })
    expect(attach().attributes('disabled')).toBeDefined()
    expect((await paste([file('a.txt')])).defaultPrevented).toBe(false)
    const over = await drag('dragover')
    expect(over.defaultPrevented).toBe(true)
    expect(over.dt.dropEffect).toBe('none')
    expect(overlay().exists()).toBe(false)
    expect((await drag('drop', { files: [file('a.txt')] })).defaultPrevented).toBe(true)
    expect(attached()).toEqual([])
  })
  it('still attaches while loading, for the next prompt', async () => {
    make({ attachable: true, loading: true })
    expect(attach().attributes('disabled')).toBeUndefined()
    await paste([file('a.txt')])
    expect(attached()).toHaveLength(1)
  })
})

describe('PromptInput sending files without text', () => {
  it('keeps the text rule by default, even with files', async () => {
    make({ fileCount: 2 })
    expect(send().attributes('disabled')).toBeDefined()
  })
  it('sends an empty string when sendFilesOnly is on and files are attached', async () => {
    make({ sendFilesOnly: true, fileCount: 0 })
    expect(send().attributes('disabled')).toBeDefined()
    await wrapper!.setProps({ fileCount: 1 })
    await send().trigger('click')
    expect(wrapper!.emitted('submit')).toEqual([['']])
  })
  it('stays blocked over the limit and while loading', async () => {
    make({ sendFilesOnly: true, fileCount: 1, maxLength: 2, modelValue: 'long' })
    expect(send().attributes('disabled')).toBeDefined()
    await wrapper!.setProps({ modelValue: '', loading: true })
    ;(wrapper!.vm as unknown as { submit: () => void }).submit()
    expect(wrapper!.emitted('submit')).toBeUndefined()
  })
})

describe('PromptInput announcements and labels', () => {
  it('announces accepted and rejected files in one polite region', async () => {
    make({ attachable: true, multiple: true, accept: '.txt' })
    expect(status().attributes('role')).toBe('status')
    await paste([file('a.txt')])
    expect(status().text()).toBe('a.txt added')
    await paste([file('b.txt'), file('c.txt'), file('d.pdf')])
    expect(status().text()).toBe('d.pdf: file type not allowed. 2 files added')
  })
  it('leaves accepted files to PromptAttachments when it is inside the prompt', async () => {
    make({ attachable: true, multiple: true, accept: '.txt' }, { header: () => h(PromptAttachments, { items: [] }) })
    await paste([file('a.txt')])
    expect(status().text()).toBe('')
    await paste([file('b.txt'), file('d.pdf')])
    expect(status().text()).toBe('d.pdf: file type not allowed')
  })
  it('takes every string from labels and from ConfigProvider', async () => {
    wrapper = mount(ConfigProvider, {
      props: { labels: { 'promptInput.attach': 'Anhängen', 'promptInput.added': '{name} hinzugefügt' } },
      slots: { default: () => h(PromptInput, { 'aria-label': 'Message', attachable: true, labels: { drop: 'Ablegen', pastedImage: 'bild-{n}' } }) },
      attachTo: document.body,
    })
    expect(attach().attributes('aria-label')).toBe('Anhängen')
    await drag('dragenter')
    expect(overlay().text()).toBe('Ablegen')
    await paste([file('image.png', 'image/png')])
    expect(status().text()).toBe('bild-1.png hinzugefügt')
  })
  it('keeps the logical overlay in right-to-left and satisfies strict mode', async () => {
    configureStrictMode('throw')
    const errors: unknown[] = []
    wrapper = mount(PromptInput, { props: { attachable: true }, attrs: { 'aria-label': 'Message', dir: 'rtl' }, attachTo: document.body, global: { config: { errorHandler: (e) => errors.push(e) } } })
    await flushPromises()
    await drag('dragenter')
    expect(overlay().classes()).toContain('inset-0')
    expect(errors).toEqual([])
  })
})
