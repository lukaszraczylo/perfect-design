import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, nextTick } from 'vue'
import BoardColumn from '../BoardColumn/BoardColumn.vue'
import BoardCard from './BoardCard.vue'

afterEach(() => {
  document.documentElement.removeAttribute('dir')
  document.documentElement.style.direction = ''
  document.body.innerHTML = ''
})

const open = async () => {
  const w = mount(
    defineComponent({ components: { BoardColumn, BoardCard }, template: `<BoardColumn id="todo" title="To do"><BoardCard id="c1" title="Sample card" move-menu /></BoardColumn>` }),
    { attachTo: document.body },
  )
  await nextTick()
  await w.find('[data-slot="board-card-move"]').trigger('keydown', { key: 'Enter' })
  await nextTick()
  await nextTick()
  return document.querySelector('[data-board-move-menu]')
}

describe('BoardCard move menu direction', () => {
  it('is left to right on a left-to-right page', async () => {
    expect((await open())?.getAttribute('dir')).toBe('ltr')
  })
  it('is right to left on a right-to-left page', async () => {
    document.documentElement.dir = 'rtl'
    document.documentElement.style.direction = 'rtl'
    expect((await open())?.getAttribute('dir')).toBe('rtl')
  })
})
