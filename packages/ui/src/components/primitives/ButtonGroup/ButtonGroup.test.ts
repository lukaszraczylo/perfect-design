import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, onErrorCaptured } from 'vue'
import { ContractError, configureStrictMode } from '../../../lib/contract'
import Button from '../Button/Button.vue'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../overlays/DropdownMenu'
import { ButtonGroup, buttonGroupVariants } from './index'

afterEach(() => configureStrictMode('off'))

describe('ButtonGroup', () => {
  const buttons = () => [h(Button, { variant: 'outline' }, () => 'One'), h(Button, { variant: 'outline' }, () => 'Two')]

  it('renders a named group of joined buttons', () => {
    const w = mount(ButtonGroup, { attrs: { 'aria-label': 'Sample actions' }, slots: { default: buttons } })
    expect(w.attributes('data-slot')).toBe('button-group')
    expect(w.attributes('role')).toBe('group')
    expect(w.attributes('aria-label')).toBe('Sample actions')
    expect(w.attributes('data-orientation')).toBe('horizontal')
    expect(w.classes()).toContain('[&>*:first-child]:rounded-s-md')
    expect(w.findAll('button')).toHaveLength(2)
  })

  it('stacks vertically, merges class and accepts `as`', () => {
    const w = mount(ButtonGroup, { props: { orientation: 'vertical', class: 'w-full', as: 'section' } })
    expect(w.element.tagName).toBe('SECTION')
    expect(w.classes()).toEqual(expect.arrayContaining(['flex-col', 'w-full']))
    expect(w.classes()).not.toContain('w-fit')
  })

  it('falls back to horizontal for an unknown orientation', () => {
    expect(mount(ButtonGroup, { props: { orientation: 'diagonal' as never } }).classes()).toContain('flex-row')
    expect(buttonGroupVariants()).toContain('flex-row')
  })

  it('keeps a split button menu trigger as a direct child', () => {
    const w = mount(ButtonGroup, {
      attrs: { 'aria-label': 'Save options' },
      slots: {
        default: () => [
          h(Button, null, () => 'Save'),
          h(DropdownMenu, null, () => [
            h(DropdownMenuTrigger, { asChild: true }, () => h(Button, { size: 'icon', 'aria-label': 'More' }, () => 'v')),
            h(DropdownMenuContent, null, () => h(DropdownMenuItem, null, () => 'Save a copy')),
          ]),
        ],
      },
      attachTo: document.body,
    })
    const children = Array.from((w.element as HTMLElement).children)
    expect(children.map((c) => c.tagName)).toEqual(['BUTTON', 'BUTTON'])
    expect(children[1].getAttribute('aria-haspopup')).toBe('menu')
    w.unmount()
  })

  it('throws without a name in strict mode', async () => {
    configureStrictMode('throw')
    const errors: unknown[] = []
    mount(
      defineComponent({
        setup() {
          onErrorCaptured((e) => (errors.push(e), false))
          return () => h(ButtonGroup, null, { default: buttons })
        },
      }),
    )
    await flushPromises()
    expect(errors[0]).toBeInstanceOf(ContractError)
  })
})
