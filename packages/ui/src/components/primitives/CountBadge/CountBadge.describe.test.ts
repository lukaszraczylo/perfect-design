import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref, type VNode } from 'vue'
import CountBadge from './CountBadge.vue'
import CountBadgeAnchor from './CountBadgeAnchor.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

const on = ref(true)
async function render(child: () => VNode = () => h('button', { 'aria-describedby': 'other' }, 'Inbox')) {
  on.value = true
  wrapper = mount(
    defineComponent({ render: () => h(CountBadgeAnchor, { describe: on.value }, { default: child, badge: () => h(CountBadge, { count: 3, label: '3 unread' }) }) }),
    { attachTo: document.body },
  )
  await nextTick()
  return document.querySelector('button')!
}
const described = (el: Element) =>
  (el.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent)
    .filter(Boolean)
    .join()

describe('CountBadgeAnchor describe', () => {
  it('ties the badge to the anchored control and keeps its own description', async () => {
    const button = await render()
    expect(described(button)).toContain('3 unread')
    expect(button.getAttribute('aria-describedby')).toContain('other')
  })

  it('finds a control inside a wrapper element', async () => {
    const button = await render(() => h('span', [h('button', 'Inbox')]))
    expect(described(button)).toContain('3 unread')
  })

  it('removes only its own id when switched off', async () => {
    const button = await render()
    on.value = false
    await nextTick()
    await nextTick()
    expect(button.getAttribute('aria-describedby')).toBe('other')
  })

  it('is off by default', () => {
    const w = mount(CountBadgeAnchor, { slots: { default: '<button>Inbox</button>', badge: 'x' } })
    expect(w.find('button').attributes('aria-describedby')).toBeUndefined()
    expect(w.find('[data-slot=count-badge-anchor-badge]').attributes('id')).toBeUndefined()
  })
})
