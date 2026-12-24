import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { ConfigProvider } from '../../layout/ConfigProvider'
import { Command, CommandEmpty, CommandList, CommandLoading } from './index'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})
const settle = async () => {
  await nextTick()
  await nextTick()
}

describe('CommandLoading', () => {
  it('announces loading and holds back the empty message until results are in', async () => {
    const pending = ref(true)
    wrapper = mount(defineComponent(() => () => h(Command, { shouldFilter: false, search: 'al' }, () => h(CommandList, null, () => [pending.value ? h(CommandLoading) : null, h(CommandEmpty)]))))
    await settle()
    const status = () => wrapper!.find('[data-slot="command-status"]').text()
    expect(status()).toBe('Loading results…')
    expect(wrapper.find('[data-slot="command-empty"]').exists()).toBe(false)
    const row = wrapper.find('[data-slot="command-loading"]')
    expect(row.text()).toBe('Loading results…')
    expect(row.attributes('aria-hidden')).toBe('true')
    pending.value = false
    await settle()
    expect(status()).toBe('No results found.')
    expect(wrapper.find('[data-slot="command-empty"]').exists()).toBe(true)
  })

  it('takes its text from the Command labels, the provider, or the slot', async () => {
    wrapper = mount(
      defineComponent(() => () =>
        h(ConfigProvider, { labels: { 'command.loading': 'Lädt' } }, () => [
          h(Command, null, () => [h(CommandList, null, () => [h(CommandLoading), h(CommandLoading, { class: 'mine' }, () => 'Searching')]), h(CommandEmpty)]),
          h(Command, { labels: { loading: 'Moment' } }, () => h(CommandList, null, () => [h(CommandLoading), h(CommandEmpty)])),
          h(CommandLoading),
        ]),
      ),
    )
    await settle()
    const rows = wrapper.findAll('[data-slot="command-loading"]')
    expect(rows.map((r) => r.text())).toEqual(['Lädt', 'Searching', 'Moment', 'Lädt'])
    expect(rows[1].classes()).toContain('mine')
    expect(rows[3].attributes('role')).toBe('status')
  })
})
