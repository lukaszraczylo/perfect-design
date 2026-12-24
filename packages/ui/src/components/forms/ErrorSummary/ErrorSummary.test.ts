import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, onErrorCaptured, ref } from 'vue'
import { configureStrictMode } from '../../../lib/contract'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import ErrorSummary from './ErrorSummary.vue'

afterEach(() => {
  document.body.innerHTML = ''
  configureStrictMode('off')
})

describe('ErrorSummary', () => {
  it('lists errors as links, named by its heading, without a live region', () => {
    const w = mount(ErrorSummary, { props: { errors: { name: 'Enter a name', other: '' } }, attrs: { id: 'sum' } })
    const root = w.find('[data-slot="error-summary"]')
    expect(root.attributes()).toMatchObject({ role: 'group', tabindex: '-1', id: 'sum' })
    const title = w.find('h2')
    expect(title.text()).toBe('Check these fields')
    expect(root.attributes('aria-labelledby')).toBe(title.attributes('id'))
    expect(w.findAll('a')).toHaveLength(1)
    expect(w.find('a').attributes('href')).toBe('#name')
    expect(w.html()).not.toMatch(/aria-live|role="alert"/)
  })

  it('renders nothing without errors and follows the prop', async () => {
    const w = mount(ErrorSummary, { props: { errors: {} } })
    expect(w.find('[data-slot]').exists()).toBe(false)
    await w.setProps({ errors: { a: 'مطلوب' } })
    expect(w.find('a').text()).toBe('مطلوب')
  })

  it('takes idFor, title, level, class and labels', async () => {
    const w = mount(ErrorSummary, { props: { errors: { a: 'x' }, idFor: (k: string) => `id-${k}`, title: 'Fix this', level: 3, class: 'p-8' } })
    expect(w.find('a').attributes('href')).toBe('#id-a')
    expect(w.find('h3').text()).toBe('Fix this')
    expect(w.find('[data-slot="error-summary"]').classes()).toContain('p-8')
    await w.setProps({ level: 9 as never, title: undefined, labels: { title: 'Prüfen' } })
    expect(w.find('h2').text()).toBe('Prüfen')
  })

  it('reads its title from a ConfigProvider', () => {
    const w = mount(ConfigProvider, {
      props: { labels: { 'errorSummary.title': 'Felder prüfen' } },
      slots: { default: () => h(ErrorSummary, { errors: { a: 'x' } }) },
    })
    expect(w.text()).toContain('Felder prüfen')
  })

  it('focuses a control inside a wrapper, skips disabled parts and keeps the address for a missing id', async () => {
    document.body.innerHTML = '<div id="group"><button disabled>a</button><button id="b">b</button></div>'
    const w = mount(ErrorSummary, { props: { errors: { group: 'x', gone: 'y' } }, attachTo: document.body })
    const [group, gone] = w.findAll('a')
    await group!.trigger('click')
    expect(document.activeElement?.id).toBe('b')
    const event = new MouseEvent('click', { cancelable: true })
    gone!.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    w.unmount()
  })

  it('exposes focus()', () => {
    const summary = ref<{ focus: () => void } | null>(null)
    const w = mount(defineComponent({ setup: () => () => h(ErrorSummary, { ref: summary, errors: { a: 'x' } }) }), { attachTo: document.body })
    summary.value!.focus()
    expect(document.activeElement?.getAttribute('data-slot')).toBe('error-summary')
    w.unmount()
  })

  it('requires errors or a Form, and a title', async () => {
    configureStrictMode('throw')
    for (const [props, message] of [
      [{}, /requires the `errors` prop/],
      [{ errors: { a: 'x' }, title: ' ' }, /non-empty `title`/],
    ] as const) {
      const errors: string[] = []
      const w = mount(
        defineComponent({
          setup() {
            onErrorCaptured((e) => (errors.push(e.message), false))
            return () => h(ErrorSummary, props)
          },
        }),
      )
      await flushPromises()
      expect(errors[0]).toMatch(message)
      w.unmount()
    }
  })
})
