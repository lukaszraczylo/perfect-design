import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import Field from '../Field/Field.vue'
import { Rating } from '.'

afterEach(() => (document.body.innerHTML = ''))

const form = (inner: string, data: Record<string, unknown> = {}) =>
  mount({ components: { Field, Rating }, data: () => data, template: `<form>${inner}</form>` }, { attachTo: document.body })

describe('Rating in a form', () => {
  it('does not submit while disabled', () => {
    const w = form('<Rating disabled name="r" :model-value="3" aria-label="Score" />')
    expect([...new FormData(w.element as HTMLFormElement)]).toEqual([])
  })

  it('blocks submission while required and empty, and shows the message in the Field', async () => {
    const w = form('<Field label="Score" required><Rating name="r" v-model="score" /></Field>', { score: 0 })
    const el = w.element as HTMLFormElement
    await nextTick()
    expect(el.checkValidity()).toBe(false)
    await nextTick()
    expect(w.find('[data-slot=field-error]').text()).not.toBe('')
    await w.find('[data-slot=rating]').trigger('keydown', { key: 'End' })
    await nextTick()
    expect(el.checkValidity()).toBe(true)
    expect(w.find('[data-slot=field-error]').exists()).toBe(false)
  })

  it('says that it is required', async () => {
    const w = form('<Rating required aria-label="Score" />')
    await nextTick()
    const id = w.find('[data-slot=rating]').attributes('aria-describedby')!
    expect(w.find(`#${id}`).text()).toBe('Required')
  })

  it('returns to the model when a controlled parent rejects a change', async () => {
    const w = mount(Rating, { props: { modelValue: 1 }, attrs: { 'aria-label': 'Score' } })
    await w.find('[role=slider]').trigger('keydown', { key: 'End' })
    await nextTick()
    await nextTick()
    expect(w.find('[role=slider]').attributes('aria-valuenow')).toBe('1')
  })

  it('translates the fallback name and the value text', () => {
    const w = mount({
      components: { ConfigProvider, Rating },
      template: `<ConfigProvider :labels="{ 'rating.value': '{value} z {max}', 'rating.name': 'Ocena' }"><Rating :model-value="2.5" allow-half /></ConfigProvider>`,
    })
    expect(w.find('[role=slider]').attributes('aria-valuetext')).toBe('2.5 z 5')
    expect(w.find('[role=slider]').attributes('aria-label')).toBe('Ocena')
  })
})
