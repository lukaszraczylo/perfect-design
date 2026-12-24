import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'
import RelativeTime from './RelativeTime.vue'

const title = async (config: Record<string, unknown>, props: Record<string, unknown> = {}) => {
  const w = mount(ConfigProvider, { props: config, slots: { default: () => h(RelativeTime, { datetime: '2025-03-14T23:30:00Z', now: '2025-03-15T00:00:00Z', ...props }) } })
  await nextTick()
  return w.find('time').attributes('title')
}

describe('RelativeTime time zone', () => {
  it('uses the ConfigProvider zone for the absolute date', async () => {
    expect(await title({ timeZone: 'Asia/Tokyo' })).toMatch(/Mar 15.*8:30/)
  })

  it('the prop wins', async () => {
    expect(await title({ timeZone: 'Asia/Tokyo' }, { timeZone: 'UTC' })).toMatch(/Mar 14.*11:30/)
  })
})
