import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import Card from './Card/Card.vue'
import ChatReasoning from './ChatReasoning/ChatReasoning.vue'
import ChatTool from './ChatTool/ChatTool.vue'
import ConversationList from './ConversationList/ConversationList.vue'

type W = VueWrapper<any>
let w: W | undefined
afterEach(() => {
  w?.unmount()
  w = undefined
})

const disclosure = (name: string) => ({
  act: (x: W) => x.find(`[data-slot=${name}-trigger]`).trigger('click'),
  shown: (x: W) => x.find(`[data-slot=${name}-trigger]`).attributes('aria-expanded'),
})

const cases: Record<string, unknown>[] = [
  {
    name: 'Card',
    component: Card,
    model: 'modelValue',
    props: { selectable: true },
    act: (x: W) => x.trigger('click'),
    shown: (x: W) => x.attributes('aria-checked'),
    before: false,
    on: 'true',
    off: 'false',
  },
  {
    name: 'ConversationList',
    component: ConversationList,
    model: 'selected',
    props: { items: [{ id: 'a', title: 'Sample thread' }] },
    act: (x: W) => x.find('[data-slot=conversation-list-item-button]').trigger('click'),
    shown: (x: W) => x.find('[data-slot=conversation-list-item-button]').attributes('aria-current') ?? 'none',
    before: null,
    on: 'true',
    off: 'none',
  },
  { name: 'ChatTool', component: ChatTool, model: 'open', props: { name: 'sample' }, slots: { input: 'query: 1' }, ...disclosure('chat-tool'), before: false, on: 'true', off: 'false' },
  { name: 'ChatReasoning', component: ChatReasoning, model: 'open', props: { text: 'Sample reasoning' }, ...disclosure('chat-reasoning'), before: false, on: 'true', off: 'false' },
]

describe.each(cases)('$name when the model goes to undefined', ({ component, model, props, slots, act, shown, before, on, off }: any) => {
  const make = (extra: Record<string, unknown>) => (w = mount(component as any, { props: { ...props, ...extra }, slots, attachTo: document.body }) as W)

  it('clears a bound choice', async () => {
    const x = make({ [model]: before, [`onUpdate:${model}`]: (v: unknown) => x.setProps({ [model]: v }) })
    await act(x)
    await flushPromises()
    expect(shown(x)).toBe(on)
    await x.setProps({ [model]: undefined })
    await flushPromises()
    expect(shown(x)).toBe(off)
  })

  it('keeps an uncontrolled choice', async () => {
    const x = make({})
    await act(x)
    await x.setProps({ class: 'again' })
    await flushPromises()
    expect(shown(x)).toBe(on)
  })
})
