import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import List from './List.vue'
import ListItem from './ListItem.vue'

const make = (template: string, onClick: () => void = () => {}) =>
  mount({ components: { List, ListItem }, setup: () => ({ onClick }), template }, { attachTo: document.body })

describe('ListItem interactive role', () => {
  it('wraps the row content of an li in a named button', () => {
    const w = make('<List variant="interactive"><ListItem selected>Alpha<template #trailing><a href="/x">Edit</a></template></ListItem></List>')
    const li = w.find('li')
    const button = li.find('[data-slot=list-item-button]')
    expect(button.element.tagName).toBe('BUTTON')
    expect(button.attributes('type')).toBe('button')
    expect(button.text()).toBe('Alpha')
    expect(button.attributes('aria-current')).toBe('true')
    expect(li.attributes('tabindex')).toBeUndefined()
    expect(button.find('a').exists()).toBe(false)
    w.unmount()
  })
  it('clicks the item once through the button and not when disabled', async () => {
    let clicks = 0
    const on = () => clicks++
    const w = make('<List variant="interactive"><ListItem @click="onClick">A</ListItem><ListItem disabled @click="onClick">B</ListItem></List>', on)
    const [a, b] = w.findAll('button')
    await a!.trigger('click')
    expect(clicks).toBe(1)
    expect(b!.attributes('disabled')).toBeDefined()
    await b!.trigger('click')
    expect(clicks).toBe(1)
    w.unmount()
  })
  it('wraps a marked item too, and leaves other elements alone', () => {
    const w = make('<List marker="disc"><ListItem interactive>A</ListItem></List>')
    expect(w.find('li > button').text()).toBe('A')
    const div = mount(ListItem, { props: { as: 'div', interactive: true } })
    expect(div.find('button').exists()).toBe(false)
    expect(div.attributes('tabindex')).toBe('0')
    w.unmount()
  })
})
