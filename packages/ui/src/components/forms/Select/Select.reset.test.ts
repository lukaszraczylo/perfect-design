import { flushPromises, mount } from '@vue/test-utils'
import { SelectRoot } from 'reka-ui'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '.'

afterEach(() => (document.body.innerHTML = ''))

async function reset(form: HTMLFormElement) {
  form.reset()
  await new Promise((r) => setTimeout(r, 10))
  await flushPromises()
  await nextTick()
}

const template = (attrs: string) => `<form><Select name="s" ${attrs}><SelectTrigger aria-label="S"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="a">A</SelectItem><SelectItem value="b">B</SelectItem></SelectContent></Select></form>`
const components = { Select, SelectContent, SelectItem, SelectTrigger, SelectValue }

describe('Select and form reset', () => {
  it('restores the initial v-model value and submits it', async () => {
    const w = mount({ components, data: (): { v: string } => ({ v: 'b' }), template: template('v-model="v"') }, { attachTo: document.body })
    await flushPromises()
    w.findComponent(SelectRoot).vm.$emit('update:modelValue', 'a')
    await flushPromises()
    await reset(w.element as HTMLFormElement)
    expect((w.vm as unknown as { v: unknown }).v).toBe('b')
    expect(new FormData(w.element as HTMLFormElement).get('s')).toBe('b')
    w.unmount()
  })

  it('keeps an unchanged value in the submitted data', async () => {
    const w = mount({ components, template: template('default-value="b"') }, { attachTo: document.body })
    await flushPromises()
    await reset(w.element as HTMLFormElement)
    expect(new FormData(w.element as HTMLFormElement).get('s')).toBe('b')
    w.unmount()
  })
})
