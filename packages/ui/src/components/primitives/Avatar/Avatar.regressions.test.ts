import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { h } from 'vue'
import Avatar from './Avatar.vue'
import ConfigProvider from '../../layout/ConfigProvider/ConfigProvider.vue'

afterEach(() => vi.restoreAllMocks())

const stubImage = (complete: boolean, width: number) => {
  vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(complete)
  vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(width)
}

describe('Avatar image that failed before mount', () => {
  it('shows the fallback when the image is complete and empty', async () => {
    stubImage(true, 0)
    const w = mount(Avatar, { props: { src: '/missing.png', name: 'Sample Person' } })
    await flushPromises()
    expect(w.find('img').exists()).toBe(false)
    expect(w.find('[data-slot="avatar-fallback"]').text()).toBe('SP')
  })

  it.each([[true, 40], [false, 0]])('keeps the image (complete %s, width %i)', async (complete, width) => {
    stubImage(complete, width)
    const w = mount(Avatar, { props: { src: '/a.png', name: 'Sample Person' } })
    await flushPromises()
    expect(w.find('img').exists()).toBe(true)
  })
})

describe('Avatar status labels', () => {
  const name = (props: Record<string, unknown>, labels?: Record<string, string>) =>
    mount(ConfigProvider, { props: { labels }, slots: { default: () => h(Avatar, { name: 'Sample Person', status: 'success', ...props }) } })
      .find('[data-slot="avatar"]')
      .attributes('aria-label')

  it('keeps the tone name by default', () => expect(name({})).toBe('Sample Person, success'))
  it('reads the provider', () => expect(name({}, { 'avatar.success': 'en ligne' })).toBe('Sample Person, en ligne'))
  it('prefers the labels prop', () => expect(name({ labels: { success: 'online' } }, { 'avatar.success': 'x' })).toBe('Sample Person, online'))
})

describe('Avatar ring prop type', () => {
  // A Boolean-only type with skipCheck loses skipCheck in the production build and then warns.
  it('declares a string type for the build', () => {
    expect((Avatar as unknown as { props: { ring: { type: unknown } } }).props.ring.type).toEqual([String, Boolean])
  })
  it('accepts every documented string without a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    for (const ring of ['none', 'border', 'primary', 'success', 'warning', 'danger', 'info'] as const) mount(Avatar, { props: { name: 'Sample Person', ring } })
    expect(warn).not.toHaveBeenCalled()
    expect(mount(Avatar, { props: { name: 'Sample Person', ring: true } }).classes()).toContain('ring-primary')
  })
})
