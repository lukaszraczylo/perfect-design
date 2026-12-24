import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { h, nextTick, type Component, type VNode } from 'vue'
import { configureStrictMode } from '../../lib/contract'
import * as O from './index'

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r))
    await nextTick()
  }
}
const render = async (node: () => VNode) => {
  const w = mount({ render: node }, { attachTo: document.body })
  await settle()
  return w
}
const dirOf = (slot: string) => document.querySelector(`[data-slot="${slot}"]`)?.closest('[dir]:not(html)')?.getAttribute('dir')
const part = (c: Component, props: Record<string, unknown> = {}, slot: () => unknown = () => 'x') => h(c, props, slot)

const cases: [string, string, (dir?: string) => VNode][] = [
  ['Popover', 'popover-content', (dir) => part(O.Popover, { open: true, dir }, () => [part(O.PopoverTrigger), part(O.PopoverContent)])],
  ['HoverCard', 'hover-card-content', (dir) => part(O.HoverCard, { open: true, dir }, () => [part(O.HoverCardTrigger), part(O.HoverCardContent)])],
  ['Tooltip', 'tooltip-content', (dir) => part(O.TooltipProvider, {}, () => part(O.Tooltip, { open: true, dir }, () => [part(O.TooltipTrigger), part(O.TooltipContent)]))],
  ['DropdownMenu', 'dropdown-menu-content', (dir) => part(O.DropdownMenu, { open: true, dir }, () => [part(O.DropdownMenuTrigger), part(O.DropdownMenuContent, {}, () => part(O.DropdownMenuItem))])],
  [
    'DropdownMenu submenu',
    'dropdown-menu-sub-content',
    (dir) =>
      part(O.DropdownMenu, { open: true, dir }, () => [
        part(O.DropdownMenuTrigger),
        part(O.DropdownMenuContent, {}, () => part(O.DropdownMenuSub, { open: true }, () => [part(O.DropdownMenuSubTrigger), part(O.DropdownMenuSubContent, {}, () => part(O.DropdownMenuItem))])),
      ]),
  ],
  ['Command', 'command', (dir) => part(O.Command, { dir }, () => [part(O.CommandList, {}, () => [part(O.CommandEmpty), part(O.CommandItem, { value: 'a' })])])],
  ['CommandDialog', 'command', () => part(O.CommandDialog, { open: true }, () => [part(O.CommandList, {}, () => part(O.CommandEmpty))])],
]

const openContext = async (dir?: string) => {
  const w = await render(() =>
    part(O.ContextMenu, { dir }, () => [
      part(O.ContextMenuTrigger),
      part(O.ContextMenuContent, {}, () => part(O.ContextMenuSub, { open: true }, () => [part(O.ContextMenuSubTrigger), part(O.ContextMenuSubContent, {}, () => part(O.ContextMenuItem))])),
    ]),
  )
  document.querySelector('[data-slot="context-menu-trigger"]')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }))
  await settle()
  return w
}

beforeEach(() => configureStrictMode('off'))
afterEach(() => {
  document.documentElement.removeAttribute('dir')
  document.body.innerHTML = ''
})

describe.each(cases)('%s reading direction', (name, slot, node) => {
  it('stays left to right on a left-to-right page', async () => {
    const w = await render(() => node())
    expect(dirOf(slot)).toBe('ltr')
    w.unmount()
  })
  it('follows a right-to-left page', async () => {
    document.documentElement.dir = 'rtl'
    const w = await render(() => node())
    expect(dirOf(slot)).toBe('rtl')
    w.unmount()
  })
  it.runIf(name !== 'CommandDialog')('lets the dir prop win', async () => {
    document.documentElement.dir = 'rtl'
    const w = await render(() => node('ltr'))
    expect(dirOf(slot)).toBe('ltr')
    w.unmount()
  })
})

describe('ContextMenu reading direction', () => {
  it.each([
    ['ltr', 'ltr'],
    ['rtl', 'rtl'],
  ])('content and submenu are %s on a %s page', async (page, expected) => {
    document.documentElement.dir = page
    const w = await openContext()
    expect(dirOf('context-menu-content')).toBe(expected)
    expect(dirOf('context-menu-sub-content')).toBe(expected)
    w.unmount()
  })
})
