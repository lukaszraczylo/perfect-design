import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, onErrorCaptured, ref } from 'vue'
import { configureStrictMode } from '../../../lib/contract'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import PromptInput from '../PromptInput/PromptInput.vue'
import { PromptAttachments, type PromptAttachment } from './index'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  configureStrictMode('off')
})
const items: PromptAttachment[] = [
  { id: 1, name: 'notes.txt', size: 512, status: 'done' },
  { id: 2, name: 'report.pdf', size: 1536, status: 'uploading', progress: 40 },
  { id: 3, name: 'photo.png', size: 3 * 1024 * 1024, status: 'error', error: 'Too large' },
  { id: 4, name: 'data.csv' },
]
const make = (props: Record<string, unknown> = {}) => {
  const w = mount(PromptAttachments, { props: { items, ...props }, attachTo: document.body })
  wrapper = w
  return w
}
const rows = (w: VueWrapper) => w.findAll('[data-slot="prompt-attachments-item"]')

describe('PromptAttachments', () => {
  it('lists each file with name, size and status in text and icon', () => {
    const w = make()
    expect(w.attributes('data-slot')).toBe('prompt-attachments')
    expect(w.find('ul').attributes('aria-label')).toBe('Attachments')
    expect(rows(w).map((r) => r.attributes('data-status'))).toEqual(['done', 'uploading', 'error', 'pending'])
    expect(rows(w)[0]!.text()).toContain('notes.txt')
    expect(rows(w)[0]!.text()).toContain('512 byte')
    expect(rows(w)[0]!.text()).toContain('Uploaded')
    expect(rows(w)[1]!.text()).toContain('1.5 kB')
    expect(rows(w)[1]!.text()).toContain('Uploading')
    expect(rows(w)[2]!.text()).toContain('3 MB')
    expect(rows(w)[2]!.text()).toContain('Upload failed')
    expect(rows(w)[2]!.text()).toContain('Too large')
    expect(rows(w)[3]!.text()).toContain('Waiting')
    for (const row of rows(w)) expect(row.find('svg').exists()).toBe(true)
  })

  it('shows a named progress bar only while uploading', () => {
    const w = make()
    const bars = w.findAll('[data-slot="progress"]')
    expect(bars).toHaveLength(1)
    expect(bars[0]!.attributes('aria-label')).toBe('Uploading report.pdf')
    expect(bars[0]!.attributes('aria-valuenow')).toBe('40')
  })

  it('emits remove for any file and retry only for failed ones', async () => {
    const w = make()
    await w.find('[aria-label="Remove notes.txt"]').trigger('click')
    await w.find('[aria-label="Retry photo.png"]').trigger('click')
    expect(w.emitted('remove')).toEqual([[items[0]]])
    expect(w.emitted('retry')).toEqual([[items[2]]])
    expect(w.findAll('[aria-label^="Retry"]')).toHaveLength(1)
  })

  it('announces status changes and new files, not the initial ones', async () => {
    const w = make()
    await nextTick()
    const live = () => w.find('[role="status"]').text()
    expect(w.findAll('[role="status"]')).toHaveLength(1)
    expect(live()).toBe('')
    await w.setProps({ items: items.map((i) => (i.id === 2 ? { ...i, status: 'done' } : i)) })
    expect(live()).toBe('report.pdf: Uploaded')
    await w.setProps({ items: [...items.map((i) => (i.id === 2 ? { ...i, status: 'done' as const, progress: 100 } : i)), { id: 5, name: 'new.md', status: 'uploading' as const }] })
    expect(live()).toBe('new.md: Uploading')
  })

  it('renders no list without items', () => {
    const w = make({ items: [] })
    expect(w.find('ul').exists()).toBe(false)
    expect(w.text()).toBe('')
  })

  it('falls back to pending for an unknown status and omits a bad size', () => {
    const w = make({ items: [{ id: 'x', name: 'a', size: -1, status: 'nope' }] })
    expect(rows(w)[0]!.attributes('data-status')).toBe('pending')
    expect(rows(w)[0]!.text()).not.toContain('byte')
  })

  it('translates through provider and prop', () => {
    const w = mount(ConfigProvider, {
      props: { locale: 'de', labels: { 'promptAttachments.done': 'Hochgeladen', 'promptAttachments.list': 'Anhänge' } },
      slots: { default: () => h(PromptAttachments, { items: items.slice(0, 2), labels: { remove: '{name} entfernen' } }) },
    })
    wrapper = w
    expect(w.text()).toContain('Hochgeladen')
    expect(w.text()).toContain('1,5 kB')
    expect(w.find('[aria-label="Anhänge"]').exists()).toBe(true)
    expect(w.find('[aria-label="notes.txt entfernen"]').exists()).toBe(true)
  })

  it('moves focus to the next remove button, then to the prompt', async () => {
    const list = ref(items.slice(0, 2))
    const Host = defineComponent({
      setup: () => () =>
        h(PromptInput, { 'aria-label': 'Message' }, { header: () => h(PromptAttachments, { items: list.value, onRemove: (item: PromptAttachment) => (list.value = list.value.filter((i) => i.id !== item.id)) }) }),
    })
    wrapper = mount(Host, { attachTo: document.body })
    const press = async (name: string) => {
      const button = document.body.querySelector<HTMLElement>(`[aria-label="Remove ${name}"]`)!
      button.focus()
      button.click()
      await nextTick()
      await nextTick()
    }
    await press('notes.txt')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove report.pdf')
    await press('report.pdf')
    expect(document.activeElement?.tagName).toBe('TEXTAREA')
  })

  it('merges class', () => {
    expect(make({ class: 'px-2' }).classes()).toContain('px-2')
  })

  it.each([
    [[{ id: 1, name: '' }], /needs a non-empty `name`/],
    [[{ id: 1, name: 'a' }, { id: 1, name: 'b' }], /unique/],
    [[{ name: 'a' }], /needs an `id`/],
  ])('rejects bad items in strict mode', async (bad, message) => {
    configureStrictMode('throw')
    const errors: string[] = []
    wrapper = mount(
      defineComponent({
        setup() {
          onErrorCaptured((e) => (errors.push(e.message), false))
          return () => h(PromptAttachments, { items: bad as never })
        },
      }),
    )
    await nextTick()
    await nextTick()
    expect(errors.join()).toMatch(message)
  })
})
