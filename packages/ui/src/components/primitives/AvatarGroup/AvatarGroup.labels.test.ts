import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import AvatarGroup from './AvatarGroup.vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'

const items = [{ name: 'Sample A' }, { name: 'Sample B' }, { name: 'Sample C' }]
const overflow = (props: Record<string, unknown>, provider: Record<string, unknown> = {}) =>
  mount(ConfigProvider, { props: provider, slots: { default: () => h(AvatarGroup, { items, max: 1, ...props }) } })
    .find('[data-slot="avatar-group-overflow"]')
    .attributes('aria-label')

describe('AvatarGroup overflow label', () => {
  it('keeps the English default', () => expect(overflow({})).toBe('2 more'))
  it('reads the provider', () => expect(overflow({}, { labels: { 'avatarGroup.more': '{count} autres' } })).toBe('2 autres'))
  it('picks the plural form', () => expect(overflow({ max: 2, labels: { moreOne: '{count} other', more: '{count} others' } })).toBe('1 other'))
})
