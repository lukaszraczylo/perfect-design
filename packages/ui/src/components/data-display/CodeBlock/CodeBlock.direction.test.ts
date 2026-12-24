import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import CodeBlock from './CodeBlock.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

const tabs = ['a.ts', 'b.ts', 'c.ts'].map((label) => ({ label, code: label }))

describe('CodeBlock tabs in a right-to-left list', () => {
  it.each([
    ['rtl', 'ArrowLeft', 'b.ts'],
    ['rtl', 'ArrowRight', 'c.ts'],
    ['ltr', 'ArrowRight', 'b.ts'],
  ])('%s %s', async (dir, key, expected) => {
    const host = document.body.appendChild(document.createElement('div'))
    wrapper = mount(CodeBlock, { props: { tabs }, attachTo: host })
    const list = wrapper.find('[role=tablist]').element as HTMLElement
    list.style.direction = dir
    await wrapper.findAll('[role=tab]')[0]!.trigger('keydown', { key })
    await nextTick()
    expect(wrapper.find('[role=tab][aria-selected=true]').text()).toBe(expected)
  })
})
